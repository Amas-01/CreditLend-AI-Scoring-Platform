// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ICreditScorer} from "./ICreditScorer.sol";

/// @title CreditLend - Undercollateralized Lending Protocol (Polygon)
/// @notice Uses on-chain credit scoring to gate LTV tiers and applies a 20% protocol fee on borrowed principal.
/// @dev Asset is expected to be an ERC20 with 6 decimals (MockUSDC for testing).
contract CreditLend is Ownable, ReentrancyGuard {
    // Risk/LTV constants
    uint256 public constant MAX_LTV = 90;
    uint256 public constant MIN_LTV = 66;
    uint256 public constant PROTOCOL_FEE = 20; // 20% flat fee on borrowed principal

    IERC20 public immutable asset;     // Lending asset (mUSDC)
    ICreditScorer public immutable scorer; // On-chain credit scorer

    // Liquidity and debt accounting
    uint256 public totalLiquidity;           // Available liquidity for lending (excludes collateral and uncollected fees)
    uint256 public totalBorrowedPrincipal;   // Aggregate outstanding principal across users

    struct Position {
        uint256 collateral;      // Collateral (in asset units) locked in protocol
        uint256 debtPrincipal;   // Principal borrowed and outstanding
        uint256 debtFee;         // Protocol fee owed (20% of borrowed principal)
    }

    mapping(address => Position) public positions;
    mapping(address => uint256) public lpBalances; // simple LP accounting of deposits

    event Deposit(address indexed provider, uint256 amount);
    event Borrow(address indexed borrower, uint256 collateralAmount, uint256 borrowedAmount, uint256 ltvPercent, uint256 feeAmount);
    event Repay(address indexed borrower, uint256 repayAmount, uint256 feePaid, uint256 principalPaid);
    event CollateralReleased(address indexed borrower, uint256 amount);
    event Liquidate(address indexed user, address indexed liquidator, uint256 collateralSeized, uint256 feeCovered, uint256 principalCovered);

    /// @param assetAddress ERC20 asset address (MockUSDC in tests)
    /// @param scorerAddress On-chain credit scorer address
    constructor(address assetAddress, address scorerAddress) Ownable(msg.sender) {
        require(assetAddress != address(0) && scorerAddress != address(0), "Zero address");
        asset = IERC20(assetAddress);
        scorer = ICreditScorer(scorerAddress);
    }

    /// @notice Internal LTV tiering purely by score; eligibility handled in borrow path.
    function _calculateLTV(uint256 score) internal pure returns (uint256) {
        if (score >= 800) return 90;
        if (score >= 700) return 85;
        if (score >= 600) return 75;
        return MIN_LTV;
    }

    /// @notice Provide asset liquidity to the protocol.
    /// @dev Requires prior ERC20 approval.
    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount=0");
        require(asset.transferFrom(msg.sender, address(this), amount), "TransferFrom failed");

        totalLiquidity += amount;
        lpBalances[msg.sender] += amount;
        emit Deposit(msg.sender, amount);
    }

    /// @notice Borrow using provided collateral amount and on-chain credit score to determine LTV.
    /// @dev Collateral and borrowed asset are the same token (asset). Requires prior approval for collateral transfer.
    function borrow(uint256 collateralAmount) external nonReentrant {
        require(collateralAmount > 0, "Collateral=0");

        (uint256 score, , uint256 txCount, uint256 ageMonths, bool eligible) = scorer.getScore(msg.sender);
        uint256 ltvPercent = eligible ? _calculateLTV(score) : MIN_LTV;

        // Compute max borrowable based on collateral and LTV
        uint256 maxBorrow = (collateralAmount * ltvPercent) / 100;
        require(maxBorrow > 0, "Borrow too small");
        require(totalLiquidity >= maxBorrow, "Insufficient liquidity");

        // Lock collateral
        require(asset.transferFrom(msg.sender, address(this), collateralAmount), "Collateral transfer failed");

        // Update position
        Position storage p = positions[msg.sender];
        p.collateral += collateralAmount;
        p.debtPrincipal += maxBorrow;

        uint256 fee = (maxBorrow * PROTOCOL_FEE) / 100;
        p.debtFee += fee;

        // Bookkeeping
        totalBorrowedPrincipal += maxBorrow;
        totalLiquidity -= maxBorrow;

        // Transfer borrowed funds
        require(asset.transfer(msg.sender, maxBorrow), "Borrow transfer failed");

        emit Borrow(msg.sender, collateralAmount, maxBorrow, ltvPercent, fee);
    }

    /// @notice Repay outstanding debt; pays fee first then principal.
    /// @dev Requires prior ERC20 approval.
    function repay(uint256 amount) external nonReentrant {
        require(amount > 0, "Amount=0");
        Position storage p = positions[msg.sender];
        uint256 totalOwed = p.debtPrincipal + p.debtFee;
        require(totalOwed > 0, "No debt");
        require(amount <= totalOwed, "Repay > owed");

        require(asset.transferFrom(msg.sender, address(this), amount), "TransferFrom failed");

        // Pay fee to treasury (owner)
        uint256 feePaid = amount <= p.debtFee ? amount : p.debtFee;
        if (feePaid > 0) {
            p.debtFee -= feePaid;
            require(asset.transfer(owner(), feePaid), "Fee transfer failed");
        }

        // Pay principal back into liquidity
        uint256 remaining = amount - feePaid;
        uint256 principalPaid = remaining <= p.debtPrincipal ? remaining : p.debtPrincipal;
        if (principalPaid > 0) {
            p.debtPrincipal -= principalPaid;
            totalBorrowedPrincipal -= principalPaid;
            totalLiquidity += principalPaid;
        }

        emit Repay(msg.sender, amount, feePaid, principalPaid);

        // Release collateral when fully repaid
        if (p.debtPrincipal == 0 && p.debtFee == 0 && p.collateral > 0) {
            uint256 coll = p.collateral;
            p.collateral = 0;
            require(asset.transfer(msg.sender, coll), "Collateral transfer failed");
            emit CollateralReleased(msg.sender, coll);
        }
    }

    /// @notice Liquidate positions where debt principal exceeds allowed LTV against current collateral and score.
    /// @dev Health check: debtPrincipal > collateral * currentLTV% => liquidatable. Collateral seized; fee sent to treasury; principal returned to liquidity.
    function liquidate(address user) external nonReentrant {
        Position storage p = positions[user];
        require(p.debtPrincipal > 0, "No debt");

        (uint256 score, , uint256 txCount, uint256 ageMonths, bool eligible) = scorer.getScore(user);
        uint256 ltvPercent = eligible ? _calculateLTV(score) : MIN_LTV;

        // Health factor check
        require(p.debtPrincipal > (p.collateral * ltvPercent) / 100, "Position healthy");

        // Seize collateral and apply to fee then principal
        uint256 coll = p.collateral;
        p.collateral = 0;

        uint256 feeCovered = coll <= p.debtFee ? coll : p.debtFee;
        if (feeCovered > 0) {
            p.debtFee -= feeCovered;
            require(asset.transfer(owner(), feeCovered), "Fee transfer failed");
        }

        uint256 remainingColl = coll - feeCovered;
        uint256 principalCovered = remainingColl <= p.debtPrincipal ? remainingColl : p.debtPrincipal;
        if (principalCovered > 0) {
            p.debtPrincipal -= principalCovered;
            totalBorrowedPrincipal -= principalCovered;
            totalLiquidity += principalCovered;
        }

        emit Liquidate(user, msg.sender, coll, feeCovered, principalCovered);
        // Any residual debt remains outstanding without collateral; further protocol policies could be added.
    }

    /// @notice Returns the user position details.
    function getPosition(address user) external view returns (uint256 collateral, uint256 debtPrincipal, uint256 debtFee) {
        Position memory p = positions[user];
        return (p.collateral, p.debtPrincipal, p.debtFee);
    }

    /// @notice Returns currently available liquidity for new borrows.
    function availableLiquidity() external view returns (uint256) {
        return totalLiquidity;
    }
}