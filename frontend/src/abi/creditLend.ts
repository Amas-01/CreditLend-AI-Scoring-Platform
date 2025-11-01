// viem-compatible ABI for CreditLend
// Keep minimal surface necessary for the frontend flows.
export const creditLendAbi = [
  {
    "type": "function",
    "name": "deposit",
    "stateMutability": "nonpayable",
    "inputs": [
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "borrow",
    "stateMutability": "nonpayable",
    "inputs": [
      { "name": "collateralAmount", "type": "uint256" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "repay",
    "stateMutability": "nonpayable",
    "inputs": [
      { "name": "amount", "type": "uint256" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "liquidate",
    "stateMutability": "nonpayable",
    "inputs": [
      { "name": "user", "type": "address" }
    ],
    "outputs": []
  },
  {
    "type": "function",
    "name": "getPosition",
    "stateMutability": "view",
    "inputs": [
      { "name": "user", "type": "address" }
    ],
    "outputs": [
      { "name": "collateral", "type": "uint256" },
      { "name": "debtPrincipal", "type": "uint256" },
      { "name": "debtFee", "type": "uint256" }
    ]
  },
  {
    "type": "function",
    "name": "availableLiquidity",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [
      { "name": "", "type": "uint256" }
    ]
  },
  {
    "type": "function",
    "name": "PROTOCOL_FEE",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint256" }]
  },
  {
    "type": "function",
    "name": "MIN_LTV",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint256" }]
  },
  {
    "type": "function",
    "name": "MAX_LTV",
    "stateMutability": "view",
    "inputs": [],
    "outputs": [{ "name": "", "type": "uint256" }]
  }
] as const;

export type CreditLendAbi = typeof creditLendAbi;