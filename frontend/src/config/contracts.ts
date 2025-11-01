// Centralized on-chain configuration for CreditLend frontend.
// Populate these via Vite env vars (.env) for each target network.

export type HexAddress = `0x${string}`;

export type NetworkAddresses = {
  creditLend: HexAddress;
  scorer: HexAddress;
  usdc: HexAddress;
};

export const CHAIN_IDS = {
  POLYGON: 137,
  AMOY: 80002,
  MUMBAI: 80001, // legacy support
} as const;

const env = import.meta.env;

const polygon: NetworkAddresses = {
  creditLend: (env.VITE_CREDITLEND_ADDRESS_POLYGON || "0x0000000000000000000000000000000000000000") as HexAddress,
  scorer: (env.VITE_SCORER_ADDRESS_POLYGON || "0x0000000000000000000000000000000000000000") as HexAddress,
  usdc: (env.VITE_MUSDC_ADDRESS_POLYGON || "0x0000000000000000000000000000000000000000") as HexAddress,
};

const amoy: NetworkAddresses = {
  creditLend: (env.VITE_CREDITLEND_ADDRESS_AMOY || "0x0000000000000000000000000000000000000000") as HexAddress,
  scorer: (env.VITE_SCORER_ADDRESS_AMOY || "0x0000000000000000000000000000000000000000") as HexAddress,
  usdc: (env.VITE_MUSDC_ADDRESS_AMOY || "0x0000000000000000000000000000000000000000") as HexAddress,
};

// Legacy Mumbai support (kept for backward compatibility)
const mumbai: NetworkAddresses = {
  creditLend: (env.VITE_CREDITLEND_ADDRESS_MUMBAI || "0x0000000000000000000000000000000000000000") as HexAddress,
  scorer: (env.VITE_SCORER_ADDRESS_MUMBAI || "0x0000000000000000000000000000000000000000") as HexAddress,
  usdc: (env.VITE_MUSDC_ADDRESS_MUMBAI || "0x0000000000000000000000000000000000000000") as HexAddress,
};

export const ADDRESSES_BY_CHAIN_ID: Record<number, NetworkAddresses> = {
  [CHAIN_IDS.POLYGON]: polygon,
  [CHAIN_IDS.AMOY]: amoy,
  [CHAIN_IDS.MUMBAI]: mumbai,
};

export function getAddresses(chainId?: number | null): NetworkAddresses | null {
  if (!chainId) return null;
  return ADDRESSES_BY_CHAIN_ID[chainId] ?? null;
}