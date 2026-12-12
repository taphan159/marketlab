import { computeMean, computeStdDev, isConstantSeries } from './risk';

export interface CapmPoint {
  benchmark: number;
  asset: number;
  date?: string;
}

export interface CapmResult {
  beta: number;
  alphaDaily: number;
  alphaAnnualized: number;
  rSquared: number;
  correlation: number;
  residualStdError: number;
  seBeta: number;
  tStatBeta: number;
  seAlpha: number;
  tStatAlpha: number;
  n: number;
  points: CapmPoint[];
  regressionLine: Array<{ x: number; y: number }>;
}

export interface CorrelationMatrixResult {
  symbols: string[];
  matrix: number[][];
}

export function computeOlsCapm(
  assetReturns: number[],
  benchmarkReturns: number[],
  periodsPerYear = 252,
  dates?: string[]
): CapmResult {
  if (assetReturns.length !== benchmarkReturns.length) {
    throw new Error(
      'Asset and benchmark return arrays must have equal length.'
    );
  }

  const n = assetReturns.length;
  const points: CapmPoint[] = new Array<CapmPoint>(n);
  for (let i = 0; i < n; i += 1) {
    const point: CapmPoint = {
      benchmark: benchmarkReturns[i],
      asset: assetReturns[i],
    };
    if (dates?.[i] !== undefined) {
      point.date = dates[i];
    }
    points[i] = point;
  }

  if (n === 0) {
    return {
      beta: 0,
      alphaDaily: 0,
      alphaAnnualized: 0,
      rSquared: 0,
      correlation: 0,
      residualStdError: 0,
      seBeta: 0,
      tStatBeta: 0,
      seAlpha: 0,
      tStatAlpha: 0,
      n: 0,
      points: [],
      regressionLine: [],
    };
  }

  const benchConstant = isConstantSeries(benchmarkReturns);
  const assetConstant = isConstantSeries(assetReturns);
  const meanB = computeMean(benchmarkReturns);
  const meanA = computeMean(assetReturns);

  let minX = benchmarkReturns[0];
  let maxX = benchmarkReturns[0];
  let sxx = 0;
  let syy = 0;
  let sxy = 0;

  for (let i = 0; i < n; i += 1) {
    const bx = benchmarkReturns[i];
    const ay = assetReturns[i];
    if (bx < minX) minX = bx;
    if (bx > maxX) maxX = bx;
    const dx = benchConstant ? 0 : bx - meanB;
    const dy = assetConstant ? 0 : ay - meanA;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }

  if (n < 3 || benchConstant || sxx === 0) {
    const alphaDaily = meanA;
    const alphaAnnualized = periodsPerYear * alphaDaily;
    const residualStdError =
      n >= 2 && !assetConstant ? computeStdDev(assetReturns, true) : 0;
    return {
      beta: 0,
      alphaDaily,
      alphaAnnualized,
      rSquared: 0,
      correlation: 0,
      residualStdError,
      seBeta: 0,
      tStatBeta: 0,
      seAlpha: 0,
      tStatAlpha: 0,
      n,
      points,
      regressionLine: [
        { x: minX, y: alphaDaily },
        { x: maxX, y: alphaDaily },
      ],
    };
  }

  if (assetConstant || syy === 0) {
    const alphaDaily = meanA;
    const alphaAnnualized = periodsPerYear * alphaDaily;
    return {
      beta: 0,
      alphaDaily,
      alphaAnnualized,
      rSquared: 0,
      correlation: 0,
      residualStdError: 0,
      seBeta: 0,
      tStatBeta: 0,
      seAlpha: 0,
      tStatAlpha: 0,
      n,
      points,
      regressionLine: [
        { x: minX, y: alphaDaily },
        { x: maxX, y: alphaDaily },
      ],
    };
  }

  const beta = sxy / sxx;
  const alphaDaily = meanA - beta * meanB;
  const alphaAnnualized = periodsPerYear * alphaDaily;
  const correlationRaw = sxy / Math.sqrt(sxx * syy);
  const rSquaredRaw = (sxy * sxy) / (sxx * syy);

  let sse = 0;
  let maxAbsA = 0;
  for (let i = 0; i < n; i += 1) {
    const ay = assetReturns[i];
    const absA = Math.abs(ay);
    if (absA > maxAbsA) maxAbsA = absA;
    const residual = ay - alphaDaily - beta * benchmarkReturns[i];
    sse += residual * residual;
  }
  // Guard sub-ULP IEEE-754 rounding dust on exact or shifted collinear lines
  const sseThreshold = Math.max(syy * 1e-24, n * maxAbsA * maxAbsA * 1e-26);
  const effectiveSse = sse <= sseThreshold ? 0 : sse;
  const rSquared =
    effectiveSse === 0 && rSquaredRaw >= 1 - 1e-15
      ? 1
      : Math.max(0, Math.min(1, rSquaredRaw));
  const correlation =
    effectiveSse === 0 && rSquaredRaw >= 1 - 1e-15
      ? sxy >= 0
        ? 1
        : -1
      : Math.max(-1, Math.min(1, correlationRaw));
  const residualStdError = Math.sqrt(Math.max(0, effectiveSse) / (n - 2));
  const seBeta = residualStdError / Math.sqrt(sxx);
  const tStatBeta = seBeta > 0 ? beta / seBeta : 0;
  const seAlpha =
    residualStdError * Math.sqrt(1 / n + (meanB * meanB) / sxx);
  const tStatAlpha = seAlpha > 0 ? alphaDaily / seAlpha : 0;

  return {
    beta,
    alphaDaily,
    alphaAnnualized,
    rSquared,
    correlation,
    residualStdError,
    seBeta,
    tStatBeta,
    seAlpha,
    tStatAlpha,
    n,
    points,
    regressionLine: [
      { x: minX, y: alphaDaily + beta * minX },
      { x: maxX, y: alphaDaily + beta * maxX },
    ],
  };
}

export function computeCorrelationMatrix(
  seriesMap: Record<string, number[]>
): CorrelationMatrixResult {
  const symbols = Object.keys(seriesMap);
  const k = symbols.length;
  if (k === 0) {
    return { symbols: [], matrix: [] };
  }

  const matrix: number[][] = Array.from({ length: k }, () =>
    new Array<number>(k).fill(0)
  );

  for (let i = 0; i < k; i += 1) {
    matrix[i][i] = 1;
    const seriesA = seriesMap[symbols[i]];
    for (let j = i + 1; j < k; j += 1) {
      const seriesB = seriesMap[symbols[j]];
      const m = Math.min(seriesA.length, seriesB.length);
      let corr = 0;
      if (m >= 2) {
        const aOffset = seriesA.length - m;
        const bOffset = seriesB.length - m;
        const sliceA = aOffset === 0 ? seriesA : seriesA.slice(aOffset);
        const sliceB = bOffset === 0 ? seriesB : seriesB.slice(bOffset);
        if (!isConstantSeries(sliceA) && !isConstantSeries(sliceB)) {
          const meanA = computeMean(sliceA);
          const meanB = computeMean(sliceB);
          let sxx = 0;
          let syy = 0;
          let sxy = 0;
          for (let t = 0; t < m; t += 1) {
            const dx = sliceA[t] - meanA;
            const dy = sliceB[t] - meanB;
            sxx += dx * dx;
            syy += dy * dy;
            sxy += dx * dy;
          }
          if (sxx > 0 && syy > 0) {
            corr = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy)));
          }
        }
      }
      matrix[i][j] = corr;
      matrix[j][i] = corr;
    }
  }

  return { symbols, matrix };
}
