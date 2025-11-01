// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ICreditScorer
/// @notice Interface to read on-chain credit scores and eligibility.
interface ICreditScorer {
    /// @dev WalletScore mirrors the storage layout in the on-chain scorer implementation.
    struct WalletScore {
        uint256 score;       // 0 - 1000 inclusive
        uint256 lastUpdated; // unix timestamp
        uint256 txCount;     // historical transaction count
        uint256 ageMonths;   // wallet age in months
    }

    /// @notice Returns the current score and derived eligibility for a wallet.
    /// @param wallet The wallet to query.
    /// @return score Numeric score in range [0, 1000].
    /// @return lastUpdated Timestamp when score was last set.
    /// @return txCount Number of transactions used in scoring.
    /// @return ageMonths Wallet age in months used in scoring.
    /// @return eligible True if meets protocol eligibility rule:
    ///         score >= 600 AND ageMonths >= 24 AND txCount >= 50.
    function getScore(address wallet)
        external
        view
        returns (
            uint256 score,
            uint256 lastUpdated,
            uint256 txCount,
            uint256 ageMonths,
            bool eligible
        );
}