# CreditLend Lending Protocol

End-to-end undercollateralized lending protocol on Polygon with:
- On-chain credit scoring (signals → score computed on-chain)
- Lending pool (deposit, borrow, repay, liquidate)
- Frontend dApp (React + Vite) for user interaction
- Hardhat Ignition deployments with verification support
- Deterministic mock AI analyzer to update wallet signals

Core references:
- [`backend/contracts/ICreditScorer.sol OR ICreditScorer.interface()`](backend/contracts/ICreditScorer.sol:1)
- [`backend/contracts/OnChainCreditScorerSimple.sol OR OnChainCreditScorerSimple.contract()`](backend/contracts/OnChainCreditScorerSimple.sol:1)
- [`backend/contracts/CreditLend.sol OR CreditLend.contract()`](backend/contracts/CreditLend.sol:1)
- [`backend/contracts/MockUSDC.sol OR MockUSDC.contract()`](backend/contracts/MockUSDC.sol:1)
- [`backend/ignition/modules/CreditLendModule.ts OR CreditLendModule.module()`](backend/ignition/modules/CreditLendModule.ts:1)
- [`backend/tasks/update-signals.ts OR update-signals.task()`](backend/tasks/update-signals.ts:99)
- [`ai-engine/analyze.py OR analyze.main()`](ai-engine/analyze.py:67)
- [`frontend/src/config/contracts.ts OR getAddresses.function()`](frontend/src/config/contracts.ts:45)
- [`frontend/src/hooks/useProtocol.ts OR useProtocol.function()`](frontend/src/hooks/useProtocol.ts:16)

## Table of Contents
- Overview
- Architecture
- Prerequisites
- Setup
- Backend (Hardhat)
  - Install
  - Compile
  - Test
  - Environment
  - Deploy (Ignition)
  - Verify (Ignition and manual)
  - Persist addresses
  - Update signals (Analyzer)
- Frontend (React + Vite)
  - Configure addresses
  - Run the dApp
  - Interact with the protocol
- Troubleshooting
- Security Notes
- Project Structure
- License

---

## Overview

This project implements:
- A simple on-chain model [`OnChainCreditScorerSimple.contract()`](backend/contracts/OnChainCreditScorerSimple.sol:1) that computes a wallet score from updated signals (txCount, ageMonths).
- A lending protocol [`CreditLend.contract()`](backend/contracts/CreditLend.sol:1) with deposit/borrow/repay/liquidate flows and protocol fee.
- A deterministic mock analyzer [`analyze.main()`](ai-engine/analyze.py:67) invoked by [`update-signals.task()`](backend/tasks/update-signals.ts:99) to push signals on-chain.
- Deployments managed via [`CreditLendModule.module()`](backend/ignition/modules/CreditLendModule.ts:1).
- A frontend dApp that reads protocol state and executes interactions via [`useProtocol.function()`](frontend/src/hooks/useProtocol.ts:16).

## Architecture

- Scoring:
  - Signals (txCount, ageMonths) updated on-chain by the authorized analyzer address via [`updateSignals.function()`](backend/contracts/OnChainCreditScorerSimple.sol:53).
  - Score computed on-chain with a tiny deterministic formula [`_computeScore.function()`](backend/contracts/OnChainCreditScorerSimple.sol:44).
  - Eligibility derived in [`getScore.function()`](backend/contracts/OnChainCreditScorerSimple.sol:71): score ≥ 600 AND ageMonths ≥ 24 AND txCount ≥ 50.
- Lending:
  - Liquidity pool and positions [`Position.struct`](backend/contracts/CreditLend.sol:25).
  - Deposit [`deposit.function()`](backend/contracts/CreditLend.sol:58), Borrow [`borrow.function()`](backend/contracts/CreditLend.sol:69), Repay [`repay.function()`](backend/contracts/CreditLend.sol:103), Liquidate [`liquidate.function()`](backend/contracts/CreditLend.sol:141).
  - LTV tiers by score [`_calculateLTV.function()`](backend/contracts/CreditLend.sol:49).
- Analyzer:
  - Deterministic signals generator [`derive_metrics_from_wallet.function()`](ai-engine/analyze.py:34) → JSON.
  - Task integration [`update-signals.task()`](backend/tasks/update-signals.ts:99).

## Prerequisites

- Node.js 18+ and npm 9+
- Git
- A funded Polygon Amoy account (MATIC test funds) if deploying to Amoy

## Setup

Clone and install:

```bash
# Install backend deps
cd backend
npm ci

# Install frontend deps
cd ../frontend
npm ci
```

## Backend (Hardhat)

### Install

```bash
cd backend
npm ci
```

### Compile

```bash
npx hardhat compile
```

### Test

```bash
npx hardhat test
```

Tests include:
- [`backend/test/OnChainCreditScorerSimple.ts OR OnChainCreditScorerSimple.describe()`](backend/test/OnChainCreditScorerSimple.ts:1)
- [`backend/test/CreditLend.ts OR CreditLend.describe()`](backend/test/CreditLend.ts:1)

### Environment

Configure [`backend/.env`](backend/.env:1):

```
AMOY_RPC_URL=https://polygon-amoy.g.alchemy.com/v2/<YOUR_KEY>
POLYGON_RPC_URL=https://polygon-mainnet.g.alchemy.com/v2/<YOUR_KEY>
PRIVATE_KEY=0xYOUR_PRIVATE_KEY
POLYGONSCAN_API_KEY=YOUR_POLYGONSCAN_KEY
REPORT_GAS=true
```

Network and Etherscan/Polygonscan settings live in [`hardhat.config.ts`](backend/hardhat.config.ts:1), including a custom chain mapping for Amoy under `etherscan.customChains`.

### Deploy (Ignition)

Quick local (non-persistent) sanity deploy:

```bash
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network hardhat --write-localhost-deployment
```

Amoy deploy with built-in verification:

```bash
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network amoy --verify
# Confirm the prompt with "y" to proceed
```

This deploys:
- [`MockUSDC.contract()`](backend/contracts/MockUSDC.sol:1)
- [`OnChainCreditScorerSimple.contract()`](backend/contracts/OnChainCreditScorerSimple.sol:1)
- [`CreditLend.contract()`](backend/contracts/CreditLend.sol:1)

### Verify (Ignition and manual)

If Ignition reports `IGN1002: Verification not natively supported for chainId 80002`, the custom chain configuration in [`hardhat.config.ts`](backend/hardhat.config.ts:1) resolves this for manual verification and may enable Ignition verify depending on plugin version.

Manual verification (fully-qualified names):

```bash
# Replace addresses with your deploy outputs
npx hardhat verify --network amoy --contract contracts/MockUSDC.sol:MockUSDC 0xUSDC_ADDRESS
npx hardhat verify --network amoy --contract contracts/OnChainCreditScorerSimple.sol:OnChainCreditScorerSimple 0xSCORER_ADDRESS
npx hardhat verify --network amoy --contract contracts/CreditLend.sol:CreditLend 0xCREDITLEND_ADDRESS 0xUSDC_ADDRESS 0xSCORER_ADDRESS
```

### Persist addresses

Write deployed addresses to [`backend/addresses.json`](backend/addresses.json:1):

```json
{
  "amoy": {
    "usdc": "0x...",
    "scorer": "0x...",
    "creditLend": "0x..."
  }
}
```

## Update signals (Analyzer)

The `update-signals` task reads wallets, runs the deterministic analyzer, and pushes signals on-chain to [`OnChainCreditScorerSimple.updateSignals()`](backend/contracts/OnChainCreditScorerSimple.sol:53).

Usage:

```bash
# Default wallets file is backend/wallets.json
npx hardhat update-signals \
  --network amoy \
  --scorer 0xSCORER_ADDRESS \
  --wallets ./backend/wallets.json \
  --python ai-engine/analyze.py
```

- Analyzer script [`analyze.main()`](ai-engine/analyze.py:67) prints JSON:
  - `{ "score": number, "txCount": number, "ageMonths": number }`
- The on-chain model computes the score from txCount/ageMonths; `score` in analyzer output is informative.

---

## Frontend (React + Vite)

### Configure addresses

Populate [`frontend/.env`](frontend/.env:1):

```
VITE_CREDITLEND_ADDRESS_AMOY=0xCREDITLEND_ADDRESS
VITE_SCORER_ADDRESS_AMOY=0xSCORER_ADDRESS
VITE_MUSDC_ADDRESS_AMOY=0xUSDC_ADDRESS
```

Frontend resolves addresses by chainId using [`getAddresses.function()`](frontend/src/config/contracts.ts:45).

### Run the dApp

```bash
cd frontend
npm run dev
```

Open the printed local URL (usually http://localhost:5173) and connect your wallet on Polygon Amoy. The dApp will:
- Read available liquidity [`availableLiquidity.function()`](frontend/src/abi/creditLend.ts:55)
- Read your position [`getPosition.function()`](frontend/src/abi/creditLend.ts:42)
- Execute interactions via [`useProtocol.function()`](frontend/src/hooks/useProtocol.ts:16)

### Interact with the protocol

From the UI or using hooks:
- Deposit: calls [`deposit.function()`](frontend/src/abi/creditLend.ts:6)
- Borrow: calls [`borrow.function()`](frontend/src/abi/creditLend.ts:15)
- Repay: calls [`repay.function()`](frontend/src/abi/creditLend.ts:24)
- Liquidate (admin/operator): calls [`liquidate.function()`](frontend/src/abi/creditLend.ts:33)

Helpers in [`useProtocol.function()`](frontend/src/hooks/useProtocol.ts:16) will:
- Approve mUSDC spending
- Convert to 6-decimal units
- Submit transactions via wagmi/viem

---

## Troubleshooting

- IGN1002 during Ignition `--verify` on Amoy:
  - Ensure `etherscan.customChains` mapping exists in [`hardhat.config.ts`](backend/hardhat.config.ts:1) for `amoy` (chainId 80002).
  - Use manual `npx hardhat verify` with fully-qualified contract names.
- Deprecated Etherscan v1 API warning:
  - A single api key under `etherscan.apiKey` is set. The plugin warns about v1 deprecation; verification still works with Polygonscan endpoints.
- Verification failing:
  - Check constructor args for [`CreditLend.contract()`](backend/contracts/CreditLend.sol:41): `[assetAddress, scorerAddress]`.
  - Confirm PRIVATE_KEY is funded on Amoy.
  - Confirm sources recompiled: `npx hardhat clean && npx hardhat compile`.
- Frontend shows zero addresses:
  - Ensure [`frontend/.env`](frontend/.env:1) populated for the selected chain (Amoy/Polygon).
  - Confirm your wallet network matches.

---

## Security Notes

- This is a demonstration protocol. It lacks oracle integrations, slippage, governance, and sophisticated risk controls.
- Protocol fee is flat and the LTV tiers are simplistic. Do not use in production without audits and comprehensive threat modeling.
- Analyzer is deterministic mock logic and does not reflect real creditworthiness.

---

## Project Structure

```
.
├─ backend/
│  ├─ contracts/
│  │  ├─ CreditLend.sol
│  │  ├─ ICreditScorer.sol
│  │  ├─ OnChainCreditScorerSimple.sol
│  │  └─ MockUSDC.sol
│  ├─ ignition/modules/
│  │  └─ CreditLendModule.ts
│  ├─ tasks/
│  │  └─ update-signals.ts
│  ├─ test/
│  │  ├─ CreditLend.ts
│  │  └─ OnChainCreditScorerSimple.ts
│  ├─ hardhat.config.ts
│  ├─ package.json
│  ├─ .env
│  └─ addresses.json
├─ ai-engine/
│  └─ analyze.py
├─ frontend/
│  ├─ src/
│  │  ├─ abi/creditLend.ts
│  │  ├─ config/contracts.ts
│  │  ├─ hooks/useProtocol.ts
│  │  └─ main.tsx
│  ├─ .env
│  └─ package.json
└─ README.md
```

---

## License

This project is provided under the MIT License. Use at your own risk. Production deployment requires audits, comprehensive testing, and robust ops practices.
