// Protocol interaction hooks using wagmi/viem for CreditLend on Polygon chains.
import { useAccount, useChainId, useReadContract, useWriteContract } from "wagmi";
import type { Address } from "viem";
import { parseUnits } from "viem";
import { creditLendAbi } from "../abi/creditLend";
import { getAddresses } from "../config/contracts";

// Minimal ERC20 ABI (approve, allowance, balanceOf, decimals)
const erc20Abi = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "spender", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "owner", type: "address" }, { name: "spender", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "account", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { type: "function", name: "decimals", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint8" }] },
] as const;

export function useProtocol() {
  const { address } = useAccount();
  const chainId = useChainId();
  const addrs = getAddresses(chainId);

  const { writeContractAsync } = useWriteContract();

  // Reads
  const { data: availableLiquidity } = useReadContract({
    address: addrs?.creditLend as Address | undefined,
    abi: creditLendAbi,
    functionName: "availableLiquidity",
    query: { enabled: !!addrs?.creditLend },
  });

  const { data: position } = useReadContract({
    address: addrs?.creditLend as Address | undefined,
    abi: creditLendAbi,
    functionName: "getPosition",
    args: [address as Address],
    query: { enabled: !!addrs?.creditLend && !!address },
  });

  // Helpers
  const ensureAddresses = () => {
    if (!addrs) throw new Error("Unsupported or unknown chain. Switch to Polygon or Amoy.");
    if (!address) throw new Error("Wallet not connected.");
  };

  // mUSDC has 6 decimals
  const toUSDC = (val: string) => parseUnits(val, 6);

  // Approve ERC20 spending to protocol
  const approve = async (spender: Address, amount: bigint) => {
    ensureAddresses();
    await writeContractAsync({
      address: addrs!.usdc as Address,
      abi: erc20Abi,
      functionName: "approve",
      args: [spender, amount],
    });
  };

  // Deposit liquidity into protocol
  const deposit = async (amountInput: string) => {
    ensureAddresses();
    const amount = toUSDC(amountInput);
    // Approve protocol to pull funds
    await approve(addrs!.creditLend as Address, amount);
    // Deposit
    await writeContractAsync({
      address: addrs!.creditLend as Address,
      abi: creditLendAbi,
      functionName: "deposit",
      args: [amount],
    });
  };

  // Borrow against provided collateral (same asset)
  const borrow = async (collateralInput: string) => {
    ensureAddresses();
    const collateral = toUSDC(collateralInput);
    // Approve protocol to pull collateral
    await approve(addrs!.creditLend as Address, collateral);
    // Borrow
    await writeContractAsync({
      address: addrs!.creditLend as Address,
      abi: creditLendAbi,
      functionName: "borrow",
      args: [collateral],
    });
  };

  // Repay outstanding debt (fee is paid first by contract)
  const repay = async (amountInput: string) => {
    ensureAddresses();
    const amount = toUSDC(amountInput);
    // Approve protocol to pull repay amount
    await approve(addrs!.creditLend as Address, amount);
    // Repay
    await writeContractAsync({
      address: addrs!.creditLend as Address,
      abi: creditLendAbi,
      functionName: "repay",
      args: [amount],
    });
  };

  // Liquidate unhealthy position
  const liquidate = async (user: Address) => {
    ensureAddresses();
    await writeContractAsync({
      address: addrs!.creditLend as Address,
      abi: creditLendAbi,
      functionName: "liquidate",
      args: [user],
    });
  };

  return {
    // addresses
    addresses: addrs,
    // reads
    availableLiquidity,
    position,
    // writes
    deposit,
    borrow,
    repay,
    liquidate,
  };
}