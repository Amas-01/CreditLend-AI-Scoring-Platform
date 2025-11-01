import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("CreditLend", function () {
  const DECIMALS = 6;

  function u(amount: number | string) {
    return ethers.parseUnits(String(amount), DECIMALS);
  }

  // Mirrors contract's LTV tiers
  function calcLTV(score: number): number {
    if (score >= 800) return 90;
    if (score >= 700) return 85;
    if (score >= 600) return 75;
    return 66;
  }

  // Mirrors OnChainCreditScorerSimple scoring
  function computeScore(txCount: number, ageMonths: number): number {
    const base = 400;
    const cappedTx = txCount > 200 ? 200 : txCount;
    let score = base + ageMonths * 15 + cappedTx * 3;
    if (score > 1000) score = 1000;
    return score;
  }

  async function deployFixture() {
    const [deployer, lp, borrower, other] = await ethers.getSigners();

    const MockUSDC = await ethers.getContractFactory("MockUSDC", deployer);
    const mock = await MockUSDC.deploy();
    await mock.waitForDeployment();

    const Scorer = await ethers.getContractFactory("OnChainCreditScorerSimple", deployer);
    const scorer = await Scorer.deploy();
    await scorer.waitForDeployment();

    const CreditLend = await ethers.getContractFactory("CreditLend", deployer);
    const lend = await CreditLend.deploy(await mock.getAddress(), await scorer.getAddress());
    await lend.waitForDeployment();

    // Initial token distribution: deployer has full supply; fund LP and borrower
    // Transfer 100,000 mUSDC to LP and 10,000 mUSDC to borrower
    await mock.transfer(await lp.getAddress(), u(100_000));
    await mock.transfer(await borrower.getAddress(), u(10_000));

    return { deployer, lp, borrower, other, mock, scorer, lend };
  }

  it("accepts deposits and updates liquidity/LP balances", async () => {
    const { lp, mock, lend } = await loadFixture(deployFixture);

    const amount = u(50_000);

    await mock.connect(lp).approve(await lend.getAddress(), amount);
    const tx = await lend.connect(lp).deposit(amount);

    await expect(tx).to.emit(lend, "Deposit").withArgs(await lp.getAddress(), amount);

    const totalLiquidity = await lend.availableLiquidity();
    const lpBalance = await lend.lpBalances(await lp.getAddress());

    expect(totalLiquidity).to.equal(amount);
    expect(lpBalance).to.equal(amount);
  });

  it("borrows using on-chain score; updates position, liquidity, and transfers asset", async () => {
    const { deployer, lp, borrower, mock, scorer, lend } = await loadFixture(deployFixture);

    // LP provides liquidity
    await mock.connect(lp).approve(await lend.getAddress(), u(50_000));
    await lend.connect(lp).deposit(u(50_000));

    // Deployer is initial analyzer; set signals for borrower to get high score (>= 800 => 90% LTV)
    const txCount = 200;
    const ageMonths = 30;
    const score = computeScore(txCount, ageMonths);
    expect(score).to.be.greaterThanOrEqual(800);

    await scorer.updateSignals(await borrower.getAddress(), txCount, ageMonths);

    const ltv = calcLTV(score);
    expect(ltv).to.equal(90);

    // Borrower posts collateral and borrows
    const collateral = u(1_000);
    await mock.connect(borrower).approve(await lend.getAddress(), collateral);

    const borrowerStart = await mock.balanceOf(await borrower.getAddress());
    const liquidityStart = await lend.availableLiquidity();

    const borrowTx = await lend.connect(borrower).borrow(collateral);
    const receipt = await borrowTx.wait();
    expect(receipt?.status).to.equal(1n);

    // Compute expected borrow and fee
    const expectedBorrow = (collateral * BigInt(ltv)) / 100n;
    const expectedFee = (expectedBorrow * 20n) / 100n; // PROTOCOL_FEE = 20

    // Check events via position state
    const pos = await lend.positions(await borrower.getAddress());
    expect(pos.collateral).to.equal(collateral);
    expect(pos.debtPrincipal).to.equal(expectedBorrow);
    expect(pos.debtFee).to.equal(expectedFee);

    const borrowerEnd = await mock.balanceOf(await borrower.getAddress());
    const liquidityEnd = await lend.availableLiquidity();

    // Borrower received principal
    expect(borrowerEnd).to.equal(borrowerStart - collateral + expectedBorrow);
 // Liquidity reduced by principal
    expect(liquidityEnd).to.equal(liquidityStart - expectedBorrow);
  });

  it("repays fee first then principal, and releases collateral when fully repaid", async () => {
    const { deployer, lp, borrower, mock, scorer, lend } = await loadFixture(deployFixture);

    // LP liquidity
    await mock.connect(lp).approve(await lend.getAddress(), u(50_000));
    await lend.connect(lp).deposit(u(50_000));

    // High score path, 90% LTV
    await scorer.updateSignals(await borrower.getAddress(), 200, 30);

    // Borrow
    const collateral = u(1_000);
    await mock.connect(borrower).approve(await lend.getAddress(), collateral);
    await lend.connect(borrower).borrow(collateral);

    // Read position to compute full repay amount
    let pos = await lend.positions(await borrower.getAddress());
    const principalBefore = pos.debtPrincipal;
    const feeBefore = pos.debtFee;
    const totalOwed = principalBefore + feeBefore;

    // Borrower approves protocol to pull repayment
    await mock.connect(borrower).approve(await lend.getAddress(), totalOwed);

    const borrowerBalBefore = await mock.balanceOf(await borrower.getAddress());
    const liquidityBefore = await lend.availableLiquidity();

    const repayTx = await lend.connect(borrower).repay(totalOwed);

    // Expect Repay event and CollateralReleased event
    await expect(repayTx).to.emit(lend, "Repay").withArgs(
      await borrower.getAddress(),
      totalOwed,
      pos.debtFee,
      pos.debtPrincipal
    );

    await expect(repayTx).to.emit(lend, "CollateralReleased").withArgs(
      await borrower.getAddress(),
      collateral
    );

    // Position cleared
    pos = await lend.positions(await borrower.getAddress());
    expect(pos.debtPrincipal).to.equal(0n);
    expect(pos.debtFee).to.equal(0n);
    expect(pos.collateral).to.equal(0n);

    // Liquidity increased by principal paid
    const liquidityAfter = await lend.availableLiquidity();
    expect(liquidityAfter).to.equal(liquidityBefore + principalBefore);

    const borrowerBalAfter = await mock.balanceOf(await borrower.getAddress());
    expect(borrowerBalAfter).to.equal(borrowerBalBefore - totalOwed + collateral);
  });

  it("liquidates when score/eligibility change reduces allowed LTV below outstanding principal", async () => {
    const { deployer, lp, borrower, mock, scorer, lend } = await loadFixture(deployFixture);

    // LP provides liquidity
    await mock.connect(lp).approve(await lend.getAddress(), u(50_000));
    await lend.connect(lp).deposit(u(50_000));

    // High score, 90% LTV -> borrow
    await scorer.updateSignals(await borrower.getAddress(), 200, 30);
    const collateral = u(1_000);
    await mock.connect(borrower).approve(await lend.getAddress(), collateral);
    await lend.connect(borrower).borrow(collateral);

    // Lower the user's eligibility/ltv to MIN_LTV=66 by making ineligible
    await scorer.updateSignals(await borrower.getAddress(), 10, 1); // txCount < 50, ageMonths < 24

    // Read position snapshot before liquidation
    const posBefore = await lend.positions(await borrower.getAddress());
    const debtPrincipalBefore = posBefore.debtPrincipal;
    const debtFeeBefore = posBefore.debtFee;

    // Health check must fail now -> allow liquidation
    const tx = await lend.liquidate(await borrower.getAddress());
    await expect(tx).to.emit(lend, "Liquidate");

    // Check post-state
    const posAfter = await lend.positions(await borrower.getAddress());
    expect(posAfter.collateral).to.equal(0n);

    // Fee covered is min(collateral, debtFeeBefore)
    const expectedFeeCovered = posBefore.collateral <= debtFeeBefore ? posBefore.collateral : debtFeeBefore;
    const expectedRemainingColl = posBefore.collateral - expectedFeeCovered;
    const expectedPrincipalCovered = expectedRemainingColl <= debtPrincipalBefore ? expectedRemainingColl : debtPrincipalBefore;

    // debt reduced accordingly
    expect(posAfter.debtFee).to.equal(debtFeeBefore - expectedFeeCovered);
    expect(posAfter.debtPrincipal).to.equal(debtPrincipalBefore - expectedPrincipalCovered);

    // Liquidity increased by principalCovered
    // We don't have direct event fields to assert the exact amounts here without decoding the event,
    // but we can assert the accounting by checking totalBorrowedPrincipal storage via a public getter if present.
    // Since totalBorrowedPrincipal is public, we validate it.
    const totalBorrowed = await (lend as any).totalBorrowedPrincipal();
    expect(totalBorrowed).to.equal(debtPrincipalBefore - expectedPrincipalCovered);
  });
});