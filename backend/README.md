# Polygon Lending Protocol - Contracts

This package contains the smart contracts, Ignition deployment module, and operational tasks for the Polygon undercollateralized lending protocol.

Core contracts:
- ICreditScorer.interface( ) (contracts/contracts/ICreditScorer.sol:1)
- OnChainCreditScorerSimple.contract( ) (contracts/contracts/OnChainCreditScorerSimple.sol:1)
- CreditLend.contract( ) (contracts/contracts/CreditLend.sol:1)
- MockUSDC.contract( ) (contracts/contracts/MockUSDC.sol:1)

Deployment (Hardhat Ignition):
- CreditLendModule.module( ) (contracts/ignition/modules/CreditLendModule.ts:1) deploys:
  - MockUSDC
  - OnChainCreditScorerSimple
  - CreditLend wired to the above

Prerequisites:
- Set environment in contracts/.env
  - AMOY_RPC_URL
  - POLYGON_RPC_URL
  - PRIVATE_KEY
  - POLYGONSCAN_API_KEY (for --verify)
  - REPORT_GAS=true|false

Install and compile:
```sh
npm ci
npx hardhat compile
```

Run tests:
```sh
npx hardhat test
REPORT_GAS=true npx hardhat test
```

Local network (in-process) deploy for quick sanity:
```sh
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network hardhat --write-localhost-deployment
```

Amoy (Polygon testnet) deploy with automatic verification:
```sh
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network amoy --verify
```

Polygon mainnet deploy with automatic verification:
```sh
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network polygon --verify
```

Operational task (update on-chain signals for scoring):
- update-signals.task( ) (contracts/tasks/update-signals.ts:1)

Example (Amoy):
```sh
npx hardhat update-signals --network amoy --scorer 0xYourScorerAddress --wallets ./contracts/wallets.json --python ai-engine/analyze.py
```

Notes:
- Ignition supports built-in Etherscan/Polygonscan verification via --verify. No separate verification script is required.
- The legacy update-scores.task( ) targeting OnChainCreditScorer was removed. The protocol uses OnChainCreditScorerSimple where the score is computed on-chain from public signals.
- Ensure the deployer account (PRIVATE_KEY) has enough native MATIC for gas on Amoy/Polygon.
