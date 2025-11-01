CreditLend — Undercollateralized Lending Protocol (Polygon)

Overview
CreditLend is a production-ready lending protocol on Polygon (Amoy/Mainnet) with an on-chain credit scorer updated by an off-chain AI task.

Key Components
- Contracts: [Solidity.contract OnChainCreditScorer](contracts/contracts/OnChainCreditScorer.sol:1), [Solidity.contract CreditLend](contracts/contracts/CreditLend.sol:1), [Solidity.contract MockUSDC](contracts/contracts/MockUSDC.sol:1), [Solidity.interface ICreditScorer](contracts/contracts/ICreditScorer.sol:1)
- Hardhat Task Bridge: [TypeScript.file update-scores.ts](contracts/tasks/update-scores.ts:1) executing [Python.script analyze.py](ai-engine/analyze.py:1)
- Frontend (React + Vite + TS + Tailwind v4): wallet via RainbowKit + wagmi/viem with providers defined in [TypeScript.file src/main.tsx](frontend/src/main.tsx:1)

Prerequisites
- Node.js 20.19+ or 22.12+ (Vite 7 requires this) and npm 10+
- Python 3.8+
- A WalletConnect Project ID (https://cloud.walletconnect.com)

Environment Setup
Create contracts/.env:

AMOY_RPC_URL=https://polygon-amoy.g.alchemy.com/v2/XXXX
POLYGON_RPC_URL=https://polygon-mainnet.g.alchemy.com/v2/XXXX
PRIVATE_KEY=0xYOUR_PRIVATE_KEY
POLYGONSCAN_API_KEY=YOUR_POLYGONSCAN_KEY
ETHERSCAN_API_KEY=OPTIONAL
CMC_API_KEY=OPTIONAL
REPORT_GAS=true

Create frontend/.env:

VITE_WALLETCONNECT_PROJECT_ID=YOUR_WALLETCONNECT_PROJECT_ID
VITE_CREDITLEND_ADDRESS_POLYGON=0x...
VITE_SCORER_ADDRESS_POLYGON=0x...
VITE_MUSDC_ADDRESS_POLYGON=0x...
VITE_CREDITLEND_ADDRESS_AMOY=0x...
VITE_SCORER_ADDRESS_AMOY=0x...
VITE_MUSDC_ADDRESS_AMOY=0x...

Hardhat Project
- Config: [TypeScript.file hardhat.config.ts](contracts/hardhat.config.ts:1) uses Solidity 0.8.24 with optimizer and env-driven networks.
- Ignition deployment: [TypeScript.file CreditLendModule](contracts/ignition/modules/CreditLendModule.ts:1)

Install & Compile
cd contracts
npm install
npx hardhat compile

If compiler download fails (HH501), check internet/proxy and retry. Hardhat needs to fetch solc 0.8.24.

Deploy (Ignition)
Amoy:
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network amoy

Polygon:
npx hardhat ignition deploy ./ignition/modules/CreditLendModule.ts --network polygon

Note deployed addresses and set them in frontend/.env.

Off-Chain AI Bridge
The analyzer generates deterministic metrics from wallet addresses in [Python.script analyze.py](ai-engine/analyze.py:1).
The Hardhat task consumes metrics and updates on-chain via [TypeScript.file update-scores.ts](contracts/tasks/update-scores.ts:1).

wallets list: [JSON.file wallets.json](contracts/wallets.json:1)
Run (Amoy):
npx hardhat update-signals --network amoy --scorer 0xSCORER_ADDRESS

Run (Polygon):
npx hardhat update-signals --network polygon --scorer 0xSCORER_ADDRESS

Contracts Summary
- OnChainCreditScorer
  - Storage: mapping(address => WalletScore) where WalletScore{score,lastUpdated,txCount,ageMonths}
  - Access: only analyzer (deployer) can [Solidity.function updateScore](contracts/contracts/OnChainCreditScorer.sol:18)
  - Eligibility: score >= 600 AND ageMonths >= 24 AND txCount >= 50 in [Solidity.function getScore](contracts/contracts/OnChainCreditScorer.sol:34)
- CreditLend
  - LTV tiers via [Solidity.function _calculateLTV](contracts/contracts/CreditLend.sol:22): 90% (>=800), 85% (>=700), 75% (>=600), else 66%
  - 20% protocol fee directed to owner treasury on borrow in [Solidity.function borrow](contracts/contracts/CreditLend.sol:52)
  - Collateral return after full repayment in [Solidity.function repay](contracts/contracts/CreditLend.sol:82)
  - Liquidation when health falls below tier in [Solidity.function liquidate](contracts/contracts/CreditLend.sol:113)
- MockUSDC
  - ERC20 with 6 decimals in [Solidity.function decimals](contracts/contracts/MockUSDC.sol:14)

Frontend
- Providers and chains: [TypeScript.file src/main.tsx](frontend/src/main.tsx:1)
- Contract config: [TypeScript.file src/config/contracts.ts](frontend/src/config/contracts.ts:1)
- ABIs: [TypeScript.file src/abi/creditLend.ts](frontend/src/abi/creditLend.ts:1)
- Hooks: [TypeScript.hook useProtocol](frontend/src/hooks/useProtocol.ts:1) (deposit, borrow, repay, liquidate)
- UI: [TypeScript.file src/App.tsx](frontend/src/App.tsx:1) with RainbowKit ConnectButton

Frontend Dev
cd frontend
npm install
npm run dev

Tailwind v4 note: PostCSS plugin configured in [JavaScript.file postcss.config.js](frontend/postcss.config.js:1) using '@tailwindcss/postcss'.

Usage Flow
1) Deploy contracts on target chain and record addresses.
2) Update frontend/.env with addresses and WalletConnect ID.
3) Run update-scores task to populate on-chain credit data for borrowers.
4) Start frontend, connect wallet, and use Deposit/Borrow/Repay/Liquidate.

Security Notes
- Scorer updates restricted to analyzer via [Solidity.modifier onlyAnalyzer](contracts/contracts/OnChainCreditScorer.sol:12)
- Protocol guarded by [Solidity.inheritance ReentrancyGuard](contracts/contracts/CreditLend.sol:4) and [Solidity.inheritance Ownable](contracts/contracts/CreditLend.sol:3)
- All external calls use IERC20 safe transfer semantics and explicit checks.

Testing (optional)
- Write tests in contracts/test/ for scorer eligibility, LTV tiers, and fee accounting.
- Sample file exists: [TypeScript.file contracts/test/Lock.ts](contracts/test/Lock.ts:1) as a template. Create new tests for CreditLend/Scorer.

License
MIT. See SPDX headers in contracts.