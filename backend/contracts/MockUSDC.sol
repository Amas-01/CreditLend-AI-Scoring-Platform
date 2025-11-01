// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title MockUSDC
/// @notice Simple mintable ERC20 with 6 decimals for protocol testing.
contract MockUSDC is ERC20, Ownable {
    constructor() ERC20("Mock USDC", "mUSDC") Ownable(msg.sender) {
        // Mint 1,000,000 tokens with 6 decimals to deployer for local testing
        _mint(msg.sender, 1_000_000 * 10 ** decimals());
    }

    /// @inheritdoc ERC20
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /// @notice Mint tokens for testing/liquidity provisioning.
    /// @dev Restricted to owner (deployer / treasury).
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}