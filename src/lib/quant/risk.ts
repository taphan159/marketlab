export interface MaxDrawdownResult {
  maxDrawdown: number; // <= 0
  peakIndex: number;
  troughIndex: number;
  recoveryIndex: number | null;
  drawdownSeries: number[]; // each <= 0
}

export interface VarMetrics {
  confidence: number;
  historicalVar: number;  // positive 1-day loss magnitude
  parametricVar: number;  // positive 1-day loss magnitude
  historicalCvar: number; // positive Expected Shortfall magnitude
  parametricCvar: number; // positive Normal Expected Shortfall magnitude
}

export interface HistogramBin {
  binStart: number;
  binEnd: number;
  binCenter: number;
  label: string;
  count: number;
  density: number;
  normalPdf: number;
  normalExpectedCount: number;
}

export function isConstantSeries(values: readonly number[]): boolean {
  if (values.length <= 1) {
    return true;
  }
  const first = values[0];
  for (let i = 1; i < values.length; i += 1) {
    if (values[i] !== first) {
      return false;
    }
  }
  return true;
}

export function computeMean(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  if (isConstantSeries(values)) {
    return values[0];
  }
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
  }
  return sum / values.length;
}

export function computeStdDev(values: number[], sample = true): number {
  const n = values.length;
  if (sample && n < 2) {
    return 0;
  }
  if (!sample && n < 1) {
    return 0;
  }
  if (isConstantSeries(values)) {
    return 0;
  }
  const mean = computeMean(values);
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const diff = values[i] - mean;
    sumSq += diff * diff;
  }
  const denom = sample ? n - 1 : n;
  const variance = Math.max(0, sumSq / denom);
  return Math.sqrt(variance);
}

export function computeAnnualizedVolatility(
  returns: number[],
  periodsPerYear = 252
): number {
  if (
    returns.length < 2 ||
    !Number.isFinite(periodsPerYear) ||
    periodsPerYear <= 0
  ) {
    return 0;
  }
  return computeStdDev(returns, true) * Math.sqrt(periodsPerYear);
}

export function computeSharpeRatio(
  returns: number[],
  riskFreeRateAnnual = 0,
  periodsPerYear = 252
): number {
  if (
    returns.length < 2 ||
    !Number.isFinite(periodsPerYear) ||
    periodsPerYear <= 0 ||
    !Number.isFinite(riskFreeRateAnnual)
  ) {
    return 0;
  }
  const annVol = computeAnnualizedVolatility(returns, periodsPerYear);
  if (annVol === 0) {
    return 0;
  }
  const mean = computeMean(returns);
  return (periodsPerYear * mean - riskFreeRateAnnual) / annVol;
}

export function computeMaxDrawdown(prices: number[]): MaxDrawdownResult {
  const n = prices.length;
  if (n === 0) {
    return {
      maxDrawdown: 0,
      peakIndex: 0,
      troughIndex: 0,
      recoveryIndex: null,
      drawdownSeries: [],
    };
  }

  let runningPeak = prices[0];
  let runningPeakIndex = 0;
  let maxDrawdown = 0;
  let peakIndex = 0;
  let troughIndex = 0;
  const drawdownSeries: number[] = new Array<number>(n);

  for (let i = 0; i < n; i += 1) {
    const price = prices[i];
    if (price > runningPeak) {
      runningPeak = price;
      runningPeakIndex = i;
    }
    const dd = runningPeak > 0 ? (price - runningPeak) / runningPeak : 0;
    drawdownSeries[i] = dd;
    if (dd < maxDrawdown) {
      maxDrawdown = dd;
      peakIndex = runningPeakIndex;
      troughIndex = i;
    }
  }

  let recoveryIndex: number | null = null;
  if (maxDrawdown < 0) {
    const targetPeakPrice = prices[peakIndex];
    for (let t = troughIndex + 1; t < n; t += 1) {
      if (prices[t] >= targetPeakPrice) {
        recoveryIndex = t;
        break;
      }
    }
  }

  return {
    maxDrawdown,
    peakIndex,
    troughIndex,
    recoveryIndex,
    drawdownSeries,
  };
}

export function computeSkewness(values: number[]): number {
  const n = values.length;
  if (n < 3 || isConstantSeries(values)) {
    return 0;
  }
  const mean = computeMean(values);
  const stdDev = computeStdDev(values, true);
  if (stdDev === 0) {
    return 0;
  }
  let sumCubed = 0;
  for (let i = 0; i < n; i += 1) {
    const z = (values[i] - mean) / stdDev;
    sumCubed += z * z * z;
  }
  return (n / ((n - 1) * (n - 2))) * sumCubed;
}

export function computeExcessKurtosis(values: number[]): number {
  const n = values.length;
  if (n < 4 || isConstantSeries(values)) {
    return 0;
  }
  const mean = computeMean(values);
  const stdDev = computeStdDev(values, true);
  if (stdDev === 0) {
    return 0;
  }
  let sumFourth = 0;
  for (let i = 0; i < n; i += 1) {
    const z = (values[i] - mean) / stdDev;
    const z2 = z * z;
    sumFourth += z2 * z2;
  }
  const term1 =
    ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * sumFourth;
  const term2 = (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
  return term1 - term2;
}

export function normalPdf(x: number, mean: number, stdDev: number): number {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(mean) ||
    !Number.isFinite(stdDev) ||
    stdDev <= 0
  ) {
    return 0;
  }
  const z = (x - mean) / stdDev;
  return Math.exp(-0.5 * z * z) / (stdDev * Math.sqrt(2 * Math.PI));
}

/**
 * Acklam rational approximation for the inverse standard normal CDF.
 * Maximum relative error < 2.9e-9 across central and tail regions.
 */
export function inverseNormalCdf(p: number): number {
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError('Probability p must be strictly between 0 and 1.');
  }

  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.383577518672690e2,
    -3.066479806614716e1,
    2.506628277459239e0,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838e0,
    -2.549732539343734e0,
    4.374664141464968e0,
    2.938163982698783e0,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996e0,
    3.754408661907416e0,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  if (p < pLow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }

  if (p <= pHigh) {
    const q = p - 0.5;
    const r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) *
        q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }

  const q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

export function computeVarMetrics(
  returns: number[],
  confidence = 0.95
): VarMetrics {
  if (!Number.isFinite(confidence) || confidence <= 0 || confidence >= 1) {
    throw new RangeError('Confidence level must be strictly between 0 and 1.');
  }

  const p = 1 - confidence;
  if (!Number.isFinite(p) || p <= 0 || p >= 1) {
    throw new RangeError('Confidence level must be strictly between 0 and 1.');
  }

  if (returns.length === 0) {
    return {
      confidence,
      historicalVar: 0,
      parametricVar: 0,
      historicalCvar: 0,
      parametricCvar: 0,
    };
  }

  const sorted = [...returns].sort((a, b) => a - b);
  const n = sorted.length;

  const rawH = p * (n - 1);
  const nearestInt = Math.round(rawH);
  const h = Math.abs(rawH - nearestInt) < 1e-11 ? nearestInt : rawH;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  const q = sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);

  const historicalVar = -q;
  const tol = Number.EPSILON * Math.max(1, Math.abs(q));
  const tail = sorted.filter((x) => x <= q + tol);
  const historicalCvar = tail.length > 0 ? -computeMean(tail) : -sorted[0];

  const mean = computeMean(returns);
  const stdDev = computeStdDev(returns, true);
  const z = inverseNormalCdf(p);
  const parametricVar = -(mean + stdDev * z);
  const phi = normalPdf(z, 0, 1);
  const parametricCvar = (stdDev * phi) / p - mean;

  return {
    confidence,
    historicalVar,
    parametricVar,
    historicalCvar,
    parametricCvar,
  };
}

export function buildReturnHistogram(
  returns: number[],
  binCount = 30
): HistogramBin[] {
  if (!Number.isFinite(binCount)) {
    throw new RangeError('Bin count must be a finite number.');
  }

  const finiteReturns = returns.filter(Number.isFinite);
  const n = finiteReturns.length;
  if (n === 0) {
    return [];
  }

  const count = Math.max(1, Math.floor(binCount));
  let min = finiteReturns[0];
  let max = finiteReturns[0];
  for (let i = 1; i < n; i += 1) {
    if (finiteReturns[i] < min) min = finiteReturns[i];
    if (finiteReturns[i] > max) max = finiteReturns[i];
  }

  let effectiveMin = min;
  let effectiveMax = max;
  if (effectiveMin === effectiveMax) {
    const halfSpan = Math.max(Math.abs(effectiveMin) * 0.01, 0.005);
    effectiveMin -= halfSpan;
    effectiveMax += halfSpan;
  }

  const binWidth = (effectiveMax - effectiveMin) / count;
  const counts = new Array<number>(count).fill(0);

  for (let i = 0; i < n; i += 1) {
    const rawIdx = Math.floor((finiteReturns[i] - effectiveMin) / binWidth);
    const idx = Math.min(count - 1, Math.max(0, rawIdx));
    counts[idx] += 1;
  }

  const mean = computeMean(finiteReturns);
  const stdDev = computeStdDev(finiteReturns, true);
  const bins: HistogramBin[] = new Array<HistogramBin>(count);

  for (let i = 0; i < count; i += 1) {
    const binStart = effectiveMin + i * binWidth;
    const binEnd =
      i === count - 1 ? effectiveMax : effectiveMin + (i + 1) * binWidth;
    const binCenter = 0.5 * (binStart + binEnd);
    const binObsCount = counts[i];
    const density = binObsCount / (n * binWidth);
    const pdfVal = normalPdf(binCenter, mean, stdDev);
    const normalExpectedCount = pdfVal * n * binWidth;

    bins[i] = {
      binStart,
      binEnd,
      binCenter,
      label: `${(binCenter * 100).toFixed(2)}%`,
      count: binObsCount,
      density,
      normalPdf: pdfVal,
      normalExpectedCount,
    };
  }

  return bins;
}
