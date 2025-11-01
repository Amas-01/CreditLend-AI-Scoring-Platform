import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-network-helpers";

describe("OnChainCreditScorerSimple", function () {
  async function deployFixture() {
    const [deployer, analyzer, user] = await ethers.getSigners();
    const Scorer = await ethers.getContractFactory("OnChainCreditScorerSimple", deployer);
    const scorer = await Scorer.deploy();
    await scorer.waitForDeployment();
    return { deployer, analyzer, user, scorer };
  }

  function computeScore(txCount: number, ageMonths: number): number {
    const base = 400;
    const cappedTx = txCount > 200 ? 200 : txCount;
    let score = base + ageMonths * 15 + cappedTx * 3;
    if (score > 1000) score = 1000;
    return score;
  }

  it("sets deployer as initial analyzer", async () => {
    const { deployer, scorer } = await loadFixture(deployFixture);
    const analyzerAddr = await scorer.analyzer();
    expect(analyzerAddr).to.equal(await deployer.getAddress());
  });

  it("only analyzer can set a new analyzer", async () => {
    const { deployer, analyzer, scorer } = await loadFixture(deployFixture);

    // Non-analyzer attempt should revert
    await expect(scorer.connect(analyzer).setAnalyzer(await analyzer.getAddress()))
      .to.be.revertedWith("Only analyzer");

    // Deployer (current analyzer) can set a new analyzer
    const tx = await scorer.connect(deployer).setAnalyzer(await analyzer.getAddress());
    await expect(tx).to.emit(scorer, "AnalyzerChanged").withArgs(await deployer.getAddress(), await analyzer.getAddress());

    const newAnalyzer = await scorer.analyzer();
    expect(newAnalyzer).to.equal(await analyzer.getAddress());
  });

  it("updates signals and computes score on-chain", async () => {
    const { analyzer, user, scorer } = await loadFixture(deployFixture);

    // Set analyzer to analyzer signer
    await scorer.setAnalyzer(await analyzer.getAddress());

    const txCount = 73;
    const ageMonths = 26;
    const expectedScore = computeScore(txCount, ageMonths);

    const tx = await scorer.connect(analyzer).updateSignals(await user.getAddress(), txCount, ageMonths);
    await expect(tx).to.emit(scorer, "SignalsUpdated").withArgs(
      await user.getAddress(),
      txCount,
      ageMonths,
      expectedScore
    );

    const res = await scorer.getScore(await user.getAddress());
    const score = Number(res[0]);
    const lastUpdated = Number(res[1]);
    const gotTxCount = Number(res[2]);
    const gotAgeMonths = Number(res[3]);
    const eligible = Boolean(res[4]);

    expect(score).to.equal(expectedScore);
    expect(lastUpdated).to.be.greaterThan(0);
    expect(gotTxCount).to.equal(txCount);
    expect(gotAgeMonths).to.equal(ageMonths);

    // Eligibility rule: score >= 600 AND ageMonths >= 24 AND txCount >= 50
    const isEligibleRule = expectedScore >= 600 && ageMonths >= 24 && txCount >= 50;
    expect(eligible).to.equal(isEligibleRule);
  });

  it("simulateScore matches internal compute formula", async () => {
    const { scorer } = await loadFixture(deployFixture);
    const samples = [
      { txCount: 0, ageMonths: 0 },
      { txCount: 50, ageMonths: 24 },
      { txCount: 200, ageMonths: 60 },
      { txCount: 500, ageMonths: 120 }, // txCount capped at 200
    ];

    for (const s of samples) {
      const expected = computeScore(s.txCount, s.ageMonths);
      const sim = await scorer.simulateScore(s.txCount, s.ageMonths);
      expect(Number(sim)).to.equal(expected);
    }
  });

  it("eligibility boundary conditions", async () => {
    const { analyzer, user, scorer } = await loadFixture(deployFixture);
    await scorer.setAnalyzer(await analyzer.getAddress());

    // Below thresholds
    await scorer.connect(analyzer).updateSignals(await user.getAddress(), 49, 23);
    let res = await scorer.getScore(await user.getAddress());
    expect(Boolean(res[4])).to.equal(false);

    // Meets thresholds with high score
    await scorer.connect(analyzer).updateSignals(await user.getAddress(), 50, 24);
    res = await scorer.getScore(await user.getAddress());
    const score = Number(res[0]);
    expect(score).to.be.greaterThanOrEqual(600);
    expect(Boolean(res[4])).to.equal(true);
  });

  it("analyzer cannot be zero address", async () => {
    const { scorer } = await loadFixture(deployFixture);
    await expect(scorer.setAnalyzer(ethers.ZeroAddress)).to.be.revertedWith("Analyzer=0");
  });

  it("updateSignals rejects zero wallet", async () => {
    const { analyzer, scorer } = await loadFixture(deployFixture);
    await scorer.setAnalyzer(await analyzer.getAddress());
    await expect(scorer.connect(analyzer).updateSignals(ethers.ZeroAddress, 1, 1)).to.be.revertedWith("Wallet=0");
  });
});