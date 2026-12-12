import { describe, expect, it } from 'vitest';

import {
  BENCHMARK_SYMBOL,
  CORE_UNIVERSE,
  EQUITY_SYMBOLS,
  LAB_LINKS,
  MACRO_SERIES_IDS,
  TRADEABLE_SYMBOLS,
  findUniverseAsset,
} from '@/lib/constants/universe';
import {
  buildReturnHistogram,
  computeAnnualizedReturn,
  computeAnnualizedVolatility,
  computeBondDuration,
  computeBondPrice,
  computeBondPriceShockCurve,
  computeCorrelationMatrix,
  computeCumulativeReturns,
  computeDcfSensitivityMatrix,
  computeDcfValuation,
  computeExcessKurtosis,
  computeLogReturns,
  computeMaxDrawdown,
  computeMean,
  computeOlsCapm,
  computeRollingSMA,
  computeRollingVolatility,
  computeSharpeRatio,
  computeSimpleReturns,
  computeSkewness,
  computeStdDev,
  computeVarMetrics,
  inverseNormalCdf,
  normalPdf,
} from '@/lib/quant';

describe('quant/returns', () => {
  const prices = [
    100.0, 100.4, 99.9, 100.8, 101.2, 100.6, 101.5, 101.1, 102.0, 102.5, 103.0,
  ];

  it('matches analytical Benchmark 1 for simple, log, cumulative, CAGR, SMA, and rolling vol', () => {
    const simple = computeSimpleReturns(prices);
    const log = computeLogReturns(prices);
    const cumSimple = computeCumulativeReturns(simple, false);
    const cumLog = computeCumulativeReturns(log, true);
    const cagr = computeAnnualizedReturn(prices, 252);
    const sma3 = computeRollingSMA(prices, 3);
    const rollingVol5 = computeRollingVolatility(log, 5, 252);

    expect(simple).toHaveLength(10);
    expect(log).toHaveLength(10);
    expect(simple[0]).toBeCloseTo(0.004, 6);
    expect(log[0]).toBeCloseTo(0.0039920213, 6);
    expect(cumSimple[9]).toBeCloseTo(0.03, 6);
    expect(cumLog[9]).toBeCloseTo(0.03, 6);
    expect(cagr).toBeCloseTo(1.106192503, 6);

    expect(sma3[0]).toBeNull();
    expect(sma3[1]).toBeNull();
    expect(sma3[2]).toBeCloseTo(100.1, 6);
    expect(sma3[10]).toBeCloseTo(102.5, 6);

    expect(rollingVol5.slice(0, 4)).toEqual([null, null, null, null]);
    expect(rollingVol5[4]).toBeCloseTo(0.102013675, 6);
  });

  it('handles empty, single-element, non-positive prices, and invalid window edge cases', () => {
    expect(computeSimpleReturns([])).toEqual([]);
    expect(computeSimpleReturns([100])).toEqual([]);
    expect(computeLogReturns([])).toEqual([]);
    expect(computeLogReturns([100])).toEqual([]);
    expect(computeCumulativeReturns([])).toEqual([]);
    expect(computeAnnualizedReturn([])).toBe(0);
    expect(computeAnnualizedReturn([100])).toBe(0);
    expect(computeAnnualizedReturn([0, 110])).toBe(0);
    expect(computeAnnualizedReturn([100, -5])).toBe(0);

    expect(() => computeLogReturns([100, 0, 105])).toThrow(RangeError);
    expect(() => computeLogReturns([0, 100])).toThrow(RangeError);
    expect(() => computeSimpleReturns([0, 100])).toThrow(RangeError);

    expect(computeRollingSMA([10, 20, 30], 0)).toEqual([null, null, null]);
    expect(computeRollingSMA([10, 20, 30], 1.5)).toEqual([null, null, null]);
    expect(computeRollingVolatility([0.01, -0.01, 0.02], 1)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('guards non-positive terminal prices in computeSimpleReturns and IEEE-754 zero-variance in rolling volatility', () => {
    expect(() => computeSimpleReturns([100, -5])).toThrow(RangeError);
    expect(() => computeSimpleReturns([100, 0])).toThrow(RangeError);
    expect(() => computeSimpleReturns([100, Number.NaN])).toThrow(RangeError);

    for (const n of [10, 21, 252]) {
      const flat = Array.from({ length: n + 4 }, () => 0.01);
      const rolling = computeRollingVolatility(flat, n, 252);
      expect(rolling.slice(0, n - 1).every((v) => v === null)).toBe(true);
      expect(rolling.slice(n - 1).every((v) => v === 0)).toBe(true);
    }

    // Constant +1%/day price growth produces bit-identical log returns -> zero rolling volatility
    const constGrowthPrices = [100];
    for (let i = 1; i < 30; i += 1) {
      constGrowthPrices.push(constGrowthPrices[i - 1] * 1.01);
    }
    const constLog = computeLogReturns(constGrowthPrices);
    const rolling21 = computeRollingVolatility(constLog, 21, 252);
    expect(rolling21.slice(20).every((v) => v === 0)).toBe(true);
  });
});

describe('quant/risk', () => {
  const sampleReturns = [
    0.01, -0.02, 0.015, -0.005, 0.025, -0.03, 0.012, 0.008, -0.018, 0.022,
  ];

  it('matches analytical Benchmark 2 for moments, annualized vol, Sharpe, and higher moments', () => {
    const mean = computeMean(sampleReturns);
    const sampleStd = computeStdDev(sampleReturns, true);
    const popStd = computeStdDev(sampleReturns, false);
    const annVol = computeAnnualizedVolatility(sampleReturns, 252);
    const sharpe0 = computeSharpeRatio(sampleReturns, 0, 252);
    const sharpe4 = computeSharpeRatio(sampleReturns, 0.04, 252);
    const skew = computeSkewness(sampleReturns);
    const excessKurt = computeExcessKurtosis(sampleReturns);

    expect(mean).toBeCloseTo(0.0019, 6);
    expect(sampleStd).toBeCloseTo(0.0190172436, 6);
    expect(popStd).toBeCloseTo(sampleStd * Math.sqrt(9 / 10), 6);
    expect(annVol).toBeCloseTo(0.3018893837, 6);
    expect(sharpe0).toBeCloseTo(1.5860113864, 6);
    expect(sharpe4).toBeCloseTo(1.4535125237, 6);

    // Equivalence check against daily excess return formulation
    const dailyExcess = sampleReturns.map((r) => r - 0.04 / 252);
    const equivSharpe =
      (Math.sqrt(252) * computeMean(dailyExcess)) /
      computeStdDev(dailyExcess, true);
    expect(sharpe4).toBeCloseTo(equivSharpe, 10);

    expect(skew).toBeCloseTo(-0.5389913895, 6);
    expect(excessKurt).toBeCloseTo(-1.1385067978, 6);
  });

  it('verifies Acklam inverseNormalCdf precision < 1e-8 and domain guards', () => {
    const referenceQuantiles: Array<[number, number]> = [
      [0.001, -3.090232306168],
      [0.01, -2.326347874041],
      [0.025, -1.95996398454],
      [0.05, -1.644853626951],
      [0.1, -1.281551565545],
      [0.5, 0.0],
      [0.9, 1.281551565545],
      [0.95, 1.644853626951],
      [0.975, 1.95996398454],
      [0.99, 2.326347874041],
      [0.999, 3.090232306168],
    ];

    for (const [p, expected] of referenceQuantiles) {
      expect(Math.abs(inverseNormalCdf(p) - expected)).toBeLessThan(1e-8);
    }

    expect(() => inverseNormalCdf(0)).toThrow(RangeError);
    expect(() => inverseNormalCdf(1)).toThrow(RangeError);
    expect(() => inverseNormalCdf(Number.NaN)).toThrow(RangeError);
    expect(normalPdf(0, 0, 0)).toBe(0);
  });

  it('computes Historical/Parametric VaR and CVaR across 90%, 95%, 99% and handles IEEE-754 boundary', () => {
    const var90 = computeVarMetrics(sampleReturns, 0.9);
    const var95 = computeVarMetrics(sampleReturns, 0.95);
    const var99 = computeVarMetrics(sampleReturns, 0.99);

    expect(var90.historicalVar).toBeCloseTo(0.021, 6);
    expect(var90.parametricVar).toBeCloseTo(0.0224715784, 6);
    expect(var90.historicalCvar).toBeCloseTo(0.03, 6);
    expect(var90.parametricCvar).toBeCloseTo(0.0314749454, 6);

    expect(var95.historicalVar).toBeCloseTo(0.0255, 6);
    expect(var95.parametricVar).toBeCloseTo(0.0293805822, 6);
    expect(var95.historicalCvar).toBeCloseTo(0.03, 6);
    expect(var95.parametricCvar).toBeCloseTo(0.037327112, 6);

    expect(var99.historicalVar).toBeCloseTo(0.0291, 6);
    expect(var99.parametricVar).toBeCloseTo(0.0423407243, 6);
    expect(var99.historicalCvar).toBeCloseTo(0.03, 6);
    expect(var99.parametricCvar).toBeCloseTo(0.0487850282, 6);

    // Monotonicity checks
    expect(var99.historicalVar).toBeGreaterThanOrEqual(var95.historicalVar);
    expect(var95.historicalVar).toBeGreaterThanOrEqual(var90.historicalVar);
    expect(var99.parametricVar).toBeGreaterThanOrEqual(var95.parametricVar);
    expect(var95.parametricVar).toBeGreaterThanOrEqual(var90.parametricVar);
    expect(var95.parametricCvar).toBeGreaterThan(var95.parametricVar);

    // IEEE-754 boundary: n = 11, conf = 0.90 -> p * (11 - 1) = 1.0 exactly (must include sorted[1])
    const boundary11 = [-0.05, -0.03, -0.01, 0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07];
    const boundaryVar = computeVarMetrics(boundary11, 0.9);
    expect(boundaryVar.historicalVar).toBeCloseTo(0.03, 12);
    expect(boundaryVar.historicalCvar).toBeCloseTo(0.04, 12); // mean of [-0.05, -0.03]

    // Empty & constant arrays
    expect(computeVarMetrics([], 0.95)).toEqual({
      confidence: 0.95,
      historicalVar: 0,
      parametricVar: 0,
      historicalCvar: 0,
      parametricCvar: 0,
    });
    const constVar = computeVarMetrics([0.01, 0.01, 0.01], 0.95);
    expect(constVar.historicalVar).toBeCloseTo(-0.01, 6);
    expect(constVar.parametricVar).toBeCloseTo(-0.01, 6);
    expect(constVar.parametricCvar).toBeCloseTo(-0.01, 6);
  });

  it('matches analytical Benchmark 3 for Max Drawdown and handles unrecovered / monotonic / empty series', () => {
    const mddPrices = [100, 120, 110, 90, 96, 130, 104, 117];
    const res = computeMaxDrawdown(mddPrices);

    expect(res.maxDrawdown).toBeCloseTo(-0.25, 6);
    expect(res.peakIndex).toBe(1);
    expect(res.troughIndex).toBe(3);
    expect(res.recoveryIndex).toBe(5);
    expect(res.drawdownSeries[2]).toBeCloseTo(-1 / 12, 6);
    expect(res.drawdownSeries[3]).toBeCloseTo(-0.25, 6);
    expect(res.drawdownSeries[5]).toBe(0);

    const unrecovered = computeMaxDrawdown([100, 120, 90, 110]);
    expect(unrecovered.maxDrawdown).toBeCloseTo(-0.25, 6);
    expect(unrecovered.recoveryIndex).toBeNull();

    const monotonicUp = computeMaxDrawdown([100, 105, 110, 115]);
    expect(monotonicUp.maxDrawdown).toBe(0);
    expect(monotonicUp.recoveryIndex).toBeNull();

    expect(computeMaxDrawdown([])).toEqual({
      maxDrawdown: 0,
      peakIndex: 0,
      troughIndex: 0,
      recoveryIndex: null,
      drawdownSeries: [],
    });
  });

  it('builds return histogram matching Benchmark 2 density integral and constant/empty edge cases', () => {
    const bins = buildReturnHistogram(sampleReturns, 5);
    expect(bins).toHaveLength(5);
    expect(bins.map((b) => b.count)).toEqual([2, 1, 1, 3, 3]);

    const expectedCounts = [
      0.88040516, 1.66248698, 2.24662683, 2.1727044, 1.50372132,
    ];
    let densityArea = 0;
    bins.forEach((bin, i) => {
      const width = bin.binEnd - bin.binStart;
      densityArea += bin.density * width;
      expect(bin.normalExpectedCount).toBeCloseTo(expectedCounts[i], 5);
    });
    expect(densityArea).toBeCloseTo(1.0, 6);

    const constBins = buildReturnHistogram([0.01, 0.01, 0.01], 5);
    expect(constBins).toHaveLength(5);
    expect(constBins.reduce((acc, b) => acc + b.count, 0)).toBe(3);
    for (const bin of constBins) {
      expect(Number.isFinite(bin.density)).toBe(true);
      expect(Number.isFinite(bin.normalPdf)).toBe(true);
      expect(Number.isFinite(bin.normalExpectedCount)).toBe(true);
    }

    expect(buildReturnHistogram([])).toEqual([]);
  });

  it('returns exact zero variance/moments/Sharpe/normalPdf on constant n=10, 21, 252 series and guards non-finite binCount', () => {
    for (const n of [10, 21, 252]) {
      const constant = Array.from({ length: n }, () => 0.01);
      expect(computeMean(constant)).toBe(0.01);
      expect(computeStdDev(constant, true)).toBe(0);
      expect(computeStdDev(constant, false)).toBe(0);
      expect(computeAnnualizedVolatility(constant, 252)).toBe(0);
      expect(computeSharpeRatio(constant, 0.04, 252)).toBe(0);
      expect(computeSkewness(constant)).toBe(0);
      expect(computeExcessKurtosis(constant)).toBe(0);

      const bins = buildReturnHistogram(constant, 5);
      expect(bins).toHaveLength(5);
      expect(bins.reduce((acc, b) => acc + b.count, 0)).toBe(n);
      for (const bin of bins) {
        expect(bin.normalPdf).toBe(0);
        expect(bin.normalExpectedCount).toBe(0);
      }
    }

    // Constant-growth log returns (30 days at +1%/day)
    const growthPrices = [100];
    for (let i = 1; i < 30; i += 1) {
      growthPrices.push(growthPrices[i - 1] * 1.01);
    }
    const growthLogReturns = computeLogReturns(growthPrices);
    expect(computeSharpeRatio(growthLogReturns, 0.04, 252)).toBe(0);
    expect(computeSkewness(growthLogReturns)).toBe(0);
    expect(computeExcessKurtosis(growthLogReturns)).toBe(0);

    expect(() => buildReturnHistogram([0.01, 0.02], Number.NaN)).toThrow(
      RangeError
    );
    expect(() =>
      buildReturnHistogram([0.01, 0.02], Number.POSITIVE_INFINITY)
    ).toThrow(RangeError);
  });

  it('snaps Type-7 quantile index near integer for CVaR (n=751, conf=0.964) and handles near-1/near-0 confidence', () => {
    const n = 751;
    const arr = Array.from({ length: n }, (_, i) => -0.1 + i * 0.0002);
    arr[26] = -0.095;
    arr[27] = -0.015;
    for (let i = 28; i < n; i += 1) {
      arr[i] = -0.015 + (i - 27) * 0.0002;
    }

    const res = computeVarMetrics(arr, 0.964);
    const exactCvar = -arr.slice(0, 28).reduce((a, b) => a + b, 0) / 28;
    expect(res.historicalVar).toBeCloseTo(0.015, 12);
    expect(res.historicalCvar).toBeCloseTo(exactCvar, 12);

    const nearOne = computeVarMetrics([0.01, -0.02, 0.03], 0.9999999999999);
    expect(Number.isFinite(nearOne.historicalVar)).toBe(true);
    expect(Number.isFinite(nearOne.parametricVar)).toBe(true);
    expect(Number.isFinite(nearOne.historicalCvar)).toBe(true);
    expect(Number.isFinite(nearOne.parametricCvar)).toBe(true);

    const nearZero = computeVarMetrics([0.01, -0.02, 0.03], 1e-13);
    expect(Number.isFinite(nearZero.parametricVar)).toBe(true);
    expect(Number.isFinite(nearZero.parametricCvar)).toBe(true);
  });

  it('preserves full precision on rational confidence boundaries (n=1261, 11/12, 8/9, 6/7) and extreme tail 0.9999999999994', () => {
    const n = 1261;
    const cases: Array<{ confidence: number; idx: number }> = [
      { confidence: 11 / 12, idx: 105 },
      { confidence: 8 / 9, idx: 140 },
      { confidence: 6 / 7, idx: 180 },
    ];

    for (const { confidence, idx } of cases) {
      const arr = Array.from({ length: n }, (_, i) => -0.15 + i * 0.0001);
      arr[idx - 1] = -0.1;
      arr[idx] = -0.01;
      for (let j = idx + 1; j < n; j += 1) {
        arr[j] = -0.01 + (j - idx) * 0.0001;
      }

      const exactCvar =
        -arr.slice(0, idx + 1).reduce((a, b) => a + b, 0) / (idx + 1);
      const res = computeVarMetrics(arr, confidence);
      expect(res.historicalVar).toBeCloseTo(0.01, 12);
      expect(res.historicalCvar).toBeCloseTo(exactCvar, 12);
    }

    // Extreme tail confidence near 1 (p = 6e-13) without 1e12 rounding distortion
    const btc = [0.04, -0.06, 0.02, -0.03, 0.05];
    const extremeHigh = computeVarMetrics(btc, 0.9999999999994);
    expect(Math.abs(extremeHigh.parametricVar - 0.33153603847197594)).toBeLessThan(1e-5);
    expect(Math.abs(extremeHigh.parametricCvar - 0.3379416815436081)).toBeLessThan(1e-5);
  });

  it('filters NaN and Infinity elements cleanly in buildReturnHistogram', () => {
    const binsLeadingNan = buildReturnHistogram([Number.NaN, 0.01, 0.02], 3);
    expect(binsLeadingNan).toHaveLength(3);
    expect(binsLeadingNan.reduce((acc, b) => acc + b.count, 0)).toBe(2);

    let densityArea = 0;
    for (const bin of binsLeadingNan) {
      expect(Number.isFinite(bin.binStart)).toBe(true);
      expect(Number.isFinite(bin.binEnd)).toBe(true);
      expect(Number.isFinite(bin.binCenter)).toBe(true);
      expect(bin.label).not.toContain('NaN');
      expect(Number.isFinite(bin.density)).toBe(true);
      expect(Number.isFinite(bin.normalPdf)).toBe(true);
      expect(Number.isFinite(bin.normalExpectedCount)).toBe(true);
      densityArea += bin.density * (bin.binEnd - bin.binStart);
    }
    expect(densityArea).toBeCloseTo(1.0, 12);

    const binsMixedNonFinite = buildReturnHistogram(
      [0.01, Number.NaN, 0.02, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
      3
    );
    expect(binsMixedNonFinite).toEqual(binsLeadingNan);
    expect(buildReturnHistogram([Number.NaN, Number.POSITIVE_INFINITY], 3)).toEqual([]);
  });
});

describe('quant/regression', () => {
  const rm = [-0.02, -0.01, 0.0, 0.01, 0.02, 0.03, -0.015, 0.025];
  const ra = [-0.025, -0.012, 0.002, 0.014, 0.031, 0.046, -0.02, 0.038];

  it('matches analytical Benchmark 4 for OLS CAPM regression and diagnostics', () => {
    const dates = rm.map((_, i) => `2025-01-0${i + 1}`);
    const capm = computeOlsCapm(ra, rm, 252, dates);

    expect(capm.beta).toBeCloseTo(1.4274509804, 6);
    expect(capm.alphaDaily).toBeCloseTo(0.0021127451, 6);
    expect(capm.alphaAnnualized).toBeCloseTo(0.5324117647, 6);
    expect(capm.rSquared).toBeCloseTo(0.9981599402, 6);
    expect(capm.correlation).toBeCloseTo(0.9990795465, 6);
    expect(capm.residualStdError).toBeCloseTo(0.0012634893, 6);
    expect(capm.seBeta).toBeCloseTo(0.0250208167, 6);
    expect(capm.tStatBeta).toBeCloseTo(57.050535159, 6);
    expect(capm.seAlpha).toBeCloseTo(0.0004638984, 6);
    expect(capm.tStatAlpha).toBeCloseTo(4.5543276194, 6);
    expect(capm.n).toBe(8);
    expect(capm.points).toHaveLength(8);
    expect(capm.points[0].date).toBe('2025-01-01');
    expect(capm.regressionLine[0].x).toBeCloseTo(-0.02, 6);
    expect(capm.regressionLine[0].y).toBeCloseTo(-0.0264362745, 6);
    expect(capm.regressionLine[1].x).toBeCloseTo(0.03, 6);
    expect(capm.regressionLine[1].y).toBeCloseTo(0.0449362745, 6);
  });

  it('guards mismatched lengths, insufficient observations, zero variance, and collinearity', () => {
    expect(() => computeOlsCapm([0.01, 0.02], [0.01])).toThrow();

    const short = computeOlsCapm([0.01, 0.02], [0.01, 0.03]);
    expect(short.beta).toBe(0);
    expect(short.rSquared).toBe(0);

    const flatBench = computeOlsCapm([0.01, 0.02, 0.03], [0.01, 0.01, 0.01]);
    expect(flatBench.beta).toBe(0);
    expect(flatBench.tStatBeta).toBe(0);

    const flatAsset = computeOlsCapm([0.02, 0.02, 0.02], [-0.01, 0.0, 0.01]);
    expect(flatAsset.beta).toBe(0);
    expect(flatAsset.alphaDaily).toBeCloseTo(0.02, 6);
    expect(flatAsset.rSquared).toBe(0);

    // Exact collinearity: SSE = 0
    const exact = computeOlsCapm([0.01, 0.03, 0.05], [0.0, 0.01, 0.02]);
    expect(exact.beta).toBeCloseTo(2.0, 6);
    expect(exact.rSquared).toBeCloseTo(1.0, 6);
    expect(exact.residualStdError).toBe(0);
    expect(exact.tStatBeta).toBe(0);
  });

  it('computes symmetric correlation matrix with trailing overlap alignment', () => {
    const corr = computeCorrelationMatrix({
      A: [0.01, -0.02, 0.03, -0.01, 0.02],
      B: [0.02, -0.04, 0.06, -0.02, 0.04],
      C: [-0.01, 0.02, -0.03, 0.01, -0.02],
      D: [0.01, 0.01, 0.01, 0.01, 0.01],
      E: [0.01, 0.02, -0.01],
    });

    expect(corr.symbols).toEqual(['A', 'B', 'C', 'D', 'E']);
    for (let i = 0; i < 5; i += 1) {
      expect(corr.matrix[i][i]).toBe(1);
    }
    expect(corr.matrix[0][1]).toBeCloseTo(1.0, 6);
    expect(corr.matrix[0][2]).toBeCloseTo(-1.0, 6);
    expect(corr.matrix[0][3]).toBe(0);
    expect(corr.matrix[0][4]).toBeCloseTo(-0.5765566602, 6);
    expect(corr.matrix[4][0]).toBe(corr.matrix[0][4]);

    expect(computeCorrelationMatrix({})).toEqual({ symbols: [], matrix: [] });
  });

  it('handles constant n=10, 21, 252 series in CAPM and CorrelationMatrix, and shifted exact collinearity', () => {
    for (const n of [10, 21, 252]) {
      const cA = Array.from({ length: n }, () => 0.01);
      const cB = Array.from({ length: n }, () => 0.02);
      const varying = Array.from({ length: n }, (_, i) => (i % 3 === 0 ? 0.02 : -0.01));

      const capmConstConst = computeOlsCapm(cB, cA);
      expect(capmConstConst.beta).toBe(0);
      expect(capmConstConst.rSquared).toBe(0);
      expect(capmConstConst.residualStdError).toBe(0);
      expect(capmConstConst.seBeta).toBe(0);
      expect(capmConstConst.alphaDaily).toBe(0.02);

      const capmVarConst = computeOlsCapm(varying, cA);
      expect(capmVarConst.beta).toBe(0);
      expect(capmVarConst.rSquared).toBe(0);
      expect(capmVarConst.seBeta).toBe(0);
      expect(capmVarConst.tStatBeta).toBe(0);

      const capmConstVar = computeOlsCapm(cA, varying);
      expect(capmConstVar.beta).toBe(0);
      expect(capmConstVar.rSquared).toBe(0);
      expect(capmConstVar.alphaDaily).toBe(0.01);

      const corr = computeCorrelationMatrix({ A: cA, B: cB, V: varying });
      expect(corr.matrix).toEqual([
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ]);
    }

    // Shifted exact collinear line: ra = 0.5 + 1e-4 * rm
    const shiftedAsset = rm.map((x) => 0.5 + 1e-4 * x);
    const shiftedCapm = computeOlsCapm(shiftedAsset, rm);
    expect(shiftedCapm.beta).toBeCloseTo(1e-4, 10);
    expect(shiftedCapm.alphaDaily).toBeCloseTo(0.5, 10);
    expect(shiftedCapm.rSquared).toBe(1);
    expect(shiftedCapm.residualStdError).toBe(0);
    expect(shiftedCapm.seBeta).toBe(0);
    expect(shiftedCapm.tStatBeta).toBe(0);
    expect(shiftedCapm.seAlpha).toBe(0);
    expect(shiftedCapm.tStatAlpha).toBe(0);
  });
});

describe('quant/dcf', () => {
  const baseInputs = {
    baseRevenue: 1000,
    revenueGrowth: 0.08,
    operatingMargin: 0.25,
    taxRate: 0.21,
    daPercent: 0.03,
    capexPercent: 0.05,
    nwcPercent: 0.08,
    wacc: 0.1,
    terminalGrowth: 0.025,
    netDebt: 400,
    sharesOutstanding: 100,
    projectionYears: 5,
    currentPrice: 25,
  };

  it('matches analytical Benchmark 5 for FCFF projections, terminal value, and equity bridge', () => {
    const res = computeDcfValuation(baseInputs);
    expect(res.valid).toBe(true);
    expect(res.projections).toHaveLength(5);

    const expectedFcff = [
      185.3, 200.124, 216.13392, 233.4246336, 252.09860429,
    ];
    res.projections.forEach((p, idx) => {
      expect(p.fcff).toBeCloseTo(expectedFcff[idx], 6);
    });

    expect(res.sumPvFcff).toBeCloseTo(812.1964585429, 6);
    expect(res.terminalValue).toBeCloseTo(3445.347591936, 6);
    expect(res.pvTerminalValue).toBeCloseTo(2139.2897851836, 6);
    expect(res.enterpriseValue).toBeCloseTo(2951.4862437265, 6);
    expect(res.equityValue).toBeCloseTo(2551.4862437265, 6);
    expect(res.impliedSharePrice).toBeCloseTo(25.5148624373, 6);
    expect(res.upsidePercent).toBeCloseTo(0.0205944975, 6);
    expect(res.marginOfSafety).toBeCloseTo(0.0201789227, 6);
  });

  it('guards WACC <= terminalGrowth, invalid shares/years, and negative equity value', () => {
    const equalRates = computeDcfValuation({
      ...baseInputs,
      wacc: 0.04,
      terminalGrowth: 0.04,
    });
    expect(equalRates.valid).toBe(false);
    expect(equalRates.errorReason).toBeTruthy();

    const invertedRates = computeDcfValuation({
      ...baseInputs,
      wacc: 0.03,
      terminalGrowth: 0.04,
    });
    expect(invertedRates.valid).toBe(false);

    const badShares = computeDcfValuation({
      ...baseInputs,
      sharesOutstanding: 0,
    });
    expect(badShares.valid).toBe(false);

    // High net debt yields negative implied share price; marginOfSafety must stay bounded <= 0
    const negEquity = computeDcfValuation({
      ...baseInputs,
      netDebt: 5000,
    });
    expect(negEquity.valid).toBe(true);
    expect(negEquity.impliedSharePrice).toBeLessThan(0);
    expect(negEquity.marginOfSafety).toBe(-1);
  });

  it('generates 2D WACC-vs-terminalGrowth sensitivity matrix with null guards', () => {
    const waccValues = [0.03, 0.08, 0.1];
    const gValues = [0.025, 0.03, 0.04];
    const grid = computeDcfSensitivityMatrix(baseInputs, waccValues, gValues);

    expect(grid.cells).toHaveLength(3);
    expect(grid.cells[0]).toHaveLength(3);

    // Row 0: wacc = 0.03 -> 0.03 > 0.025 valid, <= 0.03 and <= 0.04 null
    expect(grid.cells[0][0].impliedSharePrice).not.toBeNull();
    expect(grid.cells[0][1].impliedSharePrice).toBeNull();
    expect(grid.cells[0][2].impliedSharePrice).toBeNull();

    // Base cell [2][0]: wacc=0.10, g=0.025 matches Benchmark 5
    expect(grid.cells[2][0].impliedSharePrice).toBeCloseTo(25.5148624373, 6);
  });

  it('guards floating-point WACC vs terminalGrowth singularity (0.04 + 0.01 + 0.01 vs 0.06)', () => {
    const floatEqual = computeDcfValuation({
      ...baseInputs,
      wacc: 0.04 + 0.01 + 0.01,
      terminalGrowth: 0.06,
    });
    expect(floatEqual.valid).toBe(false);

    const waccs: number[] = [];
    for (let w = 0.04; w <= 0.101; w += 0.01) {
      waccs.push(w);
    }
    const grid = computeDcfSensitivityMatrix(baseInputs, waccs, [0.02, 0.04, 0.06]);
    expect(grid.cells[2][2].impliedSharePrice).toBeNull();
    expect(grid.cells[2][2].upsidePercent).toBeNull();
  });

  it('guards discount factor underflow and non-finite outputs at extreme negative WACC and long horizons', () => {
    const overflowed = computeDcfValuation({
      ...baseInputs,
      wacc: -0.99,
      terminalGrowth: -1.0,
      projectionYears: 200,
    });
    expect(overflowed.valid).toBe(false);
    expect(overflowed.errorReason).toBeTruthy();
    expect(Number.isFinite(overflowed.impliedSharePrice)).toBe(true);
    expect(Number.isFinite(overflowed.enterpriseValue)).toBe(true);
  });
});

describe('quant/bonds', () => {
  it('matches analytical Benchmarks 6a–6d across par, discount, zero-coupon, and zero-yield bonds', () => {
    const b6a = computeBondDuration(1000, 0.06, 0.06, 10, 2);
    expect(b6a.price).toBeCloseTo(1000.0, 6);
    expect(b6a.macaulayDuration).toBeCloseTo(7.66189955, 6);
    expect(b6a.modifiedDuration).toBeCloseTo(7.43873743, 6);
    expect(b6a.convexity).toBeCloseTo(68.77482237, 6);
    expect(b6a.dv01).toBeCloseTo(0.74387374, 6);

    const b6b = computeBondDuration(1000, 0.05, 0.06, 5, 2);
    expect(b6b.price).toBeCloseTo(957.34898582, 6);
    expect(b6b.macaulayDuration).toBeCloseTo(4.47167861, 6);
    expect(b6b.modifiedDuration).toBeCloseTo(4.34143554, 6);
    expect(b6b.convexity).toBeCloseTo(22.30472804, 6);
    expect(b6b.dv01).toBeCloseTo(0.41562689, 6);

    const b6c = computeBondDuration(1000, 0.0, 0.05, 10, 1);
    expect(b6c.price).toBeCloseTo(613.91325354, 6);
    expect(b6c.macaulayDuration).toBeCloseTo(10.0, 6);
    expect(b6c.modifiedDuration).toBeCloseTo(9.52380952, 6);
    expect(b6c.convexity).toBeCloseTo(99.77324263, 6);
    expect(b6c.dv01).toBeCloseTo(0.58467929, 6);

    const b6d = computeBondDuration(1000, 0.05, 0.0, 10, 2);
    expect(b6d.price).toBeCloseTo(1500.0, 6);
    expect(b6d.macaulayDuration).toBeCloseTo(8.41666667, 6);
    expect(b6d.modifiedDuration).toBeCloseTo(8.41666667, 6);
    expect(b6d.convexity).toBeCloseTo(82.83333333, 6);
    expect(b6d.dv01).toBeCloseTo(1.2625, 6);

    // Central finite-difference verification of Modified Duration and Convexity
    const eps = 1e-4;
    const pUp = computeBondPrice(1000, 0.05, 0.06 + eps, 5, 2);
    const pDown = computeBondPrice(1000, 0.05, 0.06 - eps, 5, 2);
    const fdModDur = -(pUp - pDown) / (2 * eps * b6b.price);
    const fdConv = (pUp - 2 * b6b.price + pDown) / (eps * eps * b6b.price);
    expect(b6b.modifiedDuration).toBeCloseTo(fdModDur, 5);
    expect(b6b.convexity).toBeCloseTo(fdConv, 4);
  });

  it('computes bond yield-shock curves and skips unphysical negative-100% periodic yields', () => {
    const curve = computeBondPriceShockCurve(
      1000,
      0.06,
      0.06,
      10,
      [-100, 0, 100],
      2
    );
    expect(curve).toHaveLength(3);

    const plus100 = curve[2];
    expect(plus100.shockBps).toBe(100);
    expect(plus100.newYtm).toBeCloseTo(0.07, 6);
    expect(plus100.exactPrice).toBeCloseTo(928.93798349, 6);
    expect(plus100.exactPctChange).toBeCloseTo(-0.07106202, 6);
    expect(plus100.durationApproxPctChange).toBeCloseTo(-0.07438737, 6);
    expect(plus100.durationConvexityApproxPrice).toBeCloseTo(929.05137, 5);

    // Duration + convexity approximation is strictly closer to exact price than linear duration alone
    expect(
      Math.abs(plus100.durationConvexityApproxPrice - plus100.exactPrice)
    ).toBeLessThan(Math.abs(plus100.durationApproxPrice - plus100.exactPrice));

    // Extreme negative shock where 1 + newYtm / freq <= 0 is safely omitted
    const extremeCurve = computeBondPriceShockCurve(
      1000,
      0.05,
      0.02,
      5,
      [-25000, -100, 100],
      2
    );
    expect(extremeCurve).toHaveLength(2);
    expect(() => computeBondPrice(1000, 0.05, -2.0, 5, 2)).toThrow(RangeError);
  });

  it('guards extreme near -100% periodic yield discount underflow/overflow and skips unpriceable shock points', () => {
    expect(() => computeBondPrice(1000, 0.05, -1.99999, 30, 2)).toThrow(
      RangeError
    );
    expect(() => computeBondDuration(1000, 0.05, -1.99999, 30, 2)).toThrow(
      RangeError
    );
    expect(() => computeBondPrice(1000, 0.0, -1.9999, 100, 2)).toThrow(
      RangeError
    );

    const skippedOnly = computeBondPriceShockCurve(
      1000,
      0.05,
      0.04,
      100,
      [-20399],
      2
    );
    expect(skippedOnly).toEqual([]);

    const mixedCurve = computeBondPriceShockCurve(
      1000,
      0.05,
      0.04,
      100,
      [-20399, 0, 100],
      2
    );
    expect(mixedCurve).toHaveLength(2);
    expect(mixedCurve.map((pt) => pt.shockBps)).toEqual([0, 100]);
    for (const pt of mixedCurve) {
      expect(Number.isFinite(pt.exactPrice)).toBe(true);
      expect(Number.isFinite(pt.exactPctChange)).toBe(true);
    }
  });
});

describe('constants/universe', () => {
  it('exposes frozen 15-entry CORE_UNIVERSE, derived symbol sets, and LAB_LINKS', () => {
    expect(CORE_UNIVERSE).toHaveLength(15);
    expect(BENCHMARK_SYMBOL).toBe('SPY');
    expect(TRADEABLE_SYMBOLS).toHaveLength(13);
    expect(EQUITY_SYMBOLS).toHaveLength(8);
    expect(MACRO_SERIES_IDS).toEqual(['FEDFUNDS', 'DGS10']);
    expect(LAB_LINKS).toHaveLength(4);

    expect(findUniverseAsset('nvda')?.name).toBe('NVIDIA Corporation');
    expect(findUniverseAsset('btc-usd')?.assetClass).toBe('crypto');
    expect(findUniverseAsset('UNKNOWN_TICKER')).toBeUndefined();
  });
});
