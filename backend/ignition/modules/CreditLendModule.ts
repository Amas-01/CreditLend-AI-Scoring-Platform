// This setup uses Hardhat Ignition to manage smart contract deployments.
// Learn more at https://hardhat.org/ignition

import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const CreditLendModule = buildModule("CreditLendModule", (m) => {
  // Deploy testing asset (6 decimals)
  const mockUSDC = m.contract("MockUSDC");

  // Deploy simple on-chain ML scorer (signals -> score computed on-chain)
  const scorer = m.contract("OnChainCreditScorerSimple");
  
  // Deploy lending protocol wired to asset and scorer
  const creditLend = m.contract("CreditLend", [mockUSDC, scorer]);

  return { mockUSDC, scorer, creditLend };
});

export default CreditLendModule;