// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ICreditScorer} from "./ICreditScorer.sol";

contract OnChainCreditScorer is ICreditScorer {
    address public analyzer;

    mapping(address => WalletScore) public scores;

    event ScoreUpdated(address indexed wallet, uint256 score, uint256 txCount, uint256 ageMonths, uint256 timestamp);

    modifier onlyAnalyzer() {
        require(msg.sender == analyzer, "Not analyzer");
        _;
    }

    constructor() {
        analyzer = msg.sender;
    }

    function updateScore(
        address wallet,
        uint256 score_,
        uint256 txCount_,
        uint256 ageMonths_
    ) external onlyAnalyzer {
        require(wallet != address(0), "Invalid wallet");
        require(score_ <= 1000, "Score > 1000");

        WalletScore memory w = WalletScore({
            score: score_,
            lastUpdated: block.timestamp,
            txCount: txCount_,
            ageMonths: ageMonths_
        });

        scores[wallet] = w;
        emit ScoreUpdated(wallet, score_, txCount_, ageMonths_, block.timestamp);
    }

    function getScore(address wallet)
        external
        view
        override
        returns (
            uint256 score,
            uint256 lastUpdated,
            uint256 txCount,
            uint256 ageMonths,
            bool eligible
        )
    {
        WalletScore memory w = scores[wallet];
        score = w.score;
        lastUpdated = w.lastUpdated;
        txCount = w.txCount;
        ageMonths = w.ageMonths;
        eligible = (score >= 600 && ageMonths >= 24 && txCount >= 50);
    }
}