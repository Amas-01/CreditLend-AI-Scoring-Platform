import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';
import type { Address } from 'viem';
import { useState } from 'react';
import { useProtocol } from './hooks/useProtocol';

export default function App() {
  const { isConnected } = useAccount();
  const {
    addresses,
    availableLiquidity,
    position,
    deposit,
    borrow,
    repay,
    liquidate,
  } = useProtocol();

  const [depositAmount, setDepositAmount] = useState<string>('');
  const [borrowCollateral, setBorrowCollateral] = useState<string>('');
  const [repayAmount, setRepayAmount] = useState<string>('');
  const [liquidateUser, setLiquidateUser] = useState<string>('');

  const onDeposit = async () => {
    if (!depositAmount) return;
    await deposit(depositAmount);
    setDepositAmount('');
  };

  const onBorrow = async () => {
    if (!borrowCollateral) return;
    await borrow(borrowCollateral);
    setBorrowCollateral('');
  };

  const onRepay = async () => {
    if (!repayAmount) return;
    await repay(repayAmount);
    setRepayAmount('');
  };

  const onLiquidate = async () => {
    if (!liquidateUser) return;
    await liquidate(liquidateUser as Address);
    setLiquidateUser('');
  };

  return (
    <div className="min-h-screen w-full">
      <header className="border-b border-zinc-800 bg-zinc-900/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="text-xl font-semibold text-indigo-400">CreditLend</span>
            <span className="rounded bg-indigo-600/20 px-2 py-0.5 text-xs text-indigo-300">Polygon</span>
          </div>
          <ConnectButton />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-6">
        <section className="card">
          <h2 className="text-lg font-semibold mb-3">Protocol Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="rounded-md bg-zinc-900 p-3">
              <div className="text-zinc-400">Available Liquidity</div>
              <div className="mt-1 font-mono">
                {availableLiquidity ? Number(availableLiquidity) / 1_000_000 : 0} mUSDC
              </div>
            </div>
            <div className="rounded-md bg-zinc-900 p-3">
              <div className="text-zinc-400">Your Collateral</div>
              <div className="mt-1 font-mono">
                {position ? Number((position as any)[0]) / 1_000_000 : 0} mUSDC
              </div>
            </div>
            <div className="rounded-md bg-zinc-900 p-3">
              <div className="text-zinc-400">Your Debt (Principal + Fee)</div>
              <div className="mt-1 font-mono">
                {position ? (Number((position as any)[1]) + Number((position as any)[2])) / 1_000_000 : 0} mUSDC
              </div>
            </div>
          </div>
          {!isConnected && (
            <p className="mt-3 text-zinc-400">
              Connect your wallet to interact with the protocol.
            </p>
          )}
        </section>

        {/* AI Implementation Preview (Non-interactive) */}
        <section className="card">
          <h2 className="text-lg font-semibold mb-3">AI Credit Scoring (Preview)</h2>
          <p className="text-sm text-zinc-300">
            CreditLend uses smart, off‑chain AI to estimate how trustworthy your wallet is—like a simple credit check for Web3.
            It looks at three easy signals: how long the wallet has been around, how active it is, and a trust score from 0 to 1000.
            These help decide a fair, safe borrowing limit.
          </p>
          <ul className="mt-3 list-disc pl-5 text-sm text-zinc-400">
            <li>Trust score (0–1000): higher score, more borrowing power.</li>
            <li>Wallet age: older wallets build more track record.</li>
            <li>Activity: more transactions show steady use.</li>
            <li>Eligibility to unlock flexible borrowing: score ≥ 600, age ≥ 24 months, transactions ≥ 50.</li>
          </ul>
          <div className="mt-4">
            <button
              className="btn opacity-80"
              onClick={() =>
                alert(
                  'Coming soon: Your on-chain credit profile.\\n\\nOur AI highlights wallet age, activity, and a simple trust score (0–1000).\\nEligibility: score ≥ 600, age ≥ 24 months, transactions ≥ 50.\\n\\nThis preview is not interactive yet.'
                )
              }
            >
              View Analyzer (Coming Soon)
            </button>
          </div>
        </section>
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-base font-semibold mb-3">Deposit Liquidity</h3>
            <div className="space-y-3">
              <input
                type="number"
                placeholder="Amount (mUSDC)"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button className="btn w-full" disabled={!isConnected || !addresses} onClick={onDeposit}>
                Deposit
              </button>
            </div>
          </div>

          <div className="card">
            <h3 className="text-base font-semibold mb-3">Borrow</h3>
            <div className="space-y-3">
              <input
                type="number"
                placeholder="Collateral Amount (mUSDC)"
                value={borrowCollateral}
                onChange={(e) => setBorrowCollateral(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button className="btn w-full" disabled={!isConnected || !addresses} onClick={onBorrow}>
                Borrow
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="card">
            <h3 className="text-base font-semibold mb-3">Repay</h3>
            <div className="space-y-3">
              <input
                type="number"
                placeholder="Repay Amount (mUSDC)"
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button className="btn w-full" disabled={!isConnected || !addresses} onClick={onRepay}>
                Repay
              </button>
            </div>
          </div>

          <div className="card">
            <h3 className="text-base font-semibold mb-3">Liquidate</h3>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="User Address (0x...)"
                value={liquidateUser}
                onChange={(e) => setLiquidateUser(e.target.value)}
                className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button className="btn w-full" disabled={!isConnected || !addresses} onClick={onLiquidate}>
                Liquidate
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-6 text-xs text-zinc-400">
        <p>
          Powered by RainbowKit, wagmi/viem on Polygon. Protocol fee 20%, LTV tiers per score: 90% (≥800), 85% (≥700), 75% (≥600), 66% otherwise.
        </p>
      </footer>
    </div>
  );
}
