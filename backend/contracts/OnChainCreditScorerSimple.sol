// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ICreditScorer.sol";

/// @title OnChainCreditScorerSimple
/// @notice Tiny on-chain scoring model that derives a score from public signals (txCount, ageMonths).
///         The scoring formula runs on-chain; signals are updated by an analyzer address.
///         Compatibility: exposes the same getScore() shape as ICreditScorer used by CreditLend.
contract OnChainCreditScorerSimple is ICreditScorer {

    mapping(address => ICreditScorer.WalletScore) public scores;

    // Analyzer role (authorized updater of signals)
    address public analyzer;

    event AnalyzerChanged(address indexed oldAnalyzer, address indexed newAnalyzer);
    event SignalsUpdated(address indexed wallet, uint256 txCount, uint256 ageMonths, uint256 score);

    modifier onlyAnalyzer() {
        require(msg.sender == analyzer, "Only analyzer");
        _;
    }

    constructor() {
        analyzer = msg.sender;
    }

    /// @notice Set the analyzer address authorized to update wallet signals.
    function setAnalyzer(address newAnalyzer) external onlyAnalyzer {
        require(newAnalyzer != address(0), "Analyzer=0");
        emit AnalyzerChanged(analyzer, newAnalyzer);
        analyzer = newAnalyzer;
    }

    /// @dev Deterministic, on-chain scoring formula (tiny linear model).
    ///      base 400 + 15*ageMonths + 3*min(txCount,200), capped to 1000.
    function _computeScore(uint256 txCount, uint256 ageMonths) internal pure returns (uint256) {
        uint256 base = 400;
        uint256 cappedTx = txCount > 200 ? 200 : txCount;
        uint256 score = base + ageMonths * 15 + cappedTx * 3;
        if (score > 1000) score = 1000;
        return score;
    }

    /// @notice Update observed signals for a wallet. The score is computed on-chain from these signals.
    function updateSignals(address wallet, uint256 txCount, uint256 ageMonths) external onlyAnalyzer {
        require(wallet != address(0), "Wallet=0");
        uint256 score = _computeScore(txCount, ageMonths);
        scores[wallet] = ICreditScorer.WalletScore({
            score: score,
            lastUpdated: block.timestamp,
            txCount: txCount,
            ageMonths: ageMonths
        });
        emit SignalsUpdated(wallet, txCount, ageMonths, score);
    }

    /// @notice Simulate the score for given signals without writing state.
    function simulateScore(uint256 txCount, uint256 ageMonths) external pure returns (uint256) {
        return _computeScore(txCount, ageMonths);
    }

    /// @inheritdoc ICreditScorer
    function getScore(address wallet)
        external
        view
        returns (uint256 score, uint256 lastUpdated, uint256 txCount, uint256 ageMonths, bool eligible)
    {
        ICreditScorer.WalletScore memory w = scores[wallet];
        score = w.score;
        lastUpdated = w.lastUpdated;
        txCount = w.txCount;
        ageMonths = w.ageMonths;
        eligible = (score >= 600) && (ageMonths >= 24) && (txCount >= 50);
    }
}