import { computeAnnualizedVolatility, isConstantSeries } from './risk';

export function computeSimpleReturns(prices: number[]): number[] {
  if (prices.length < 2) {
    return [];
  }
  const returns = new Array<number>(prices.length - 1);
  for (let i = 1; i < prices.length; i += 1) {
    const prev = prices[i - 1];
    const curr = prices[i];
    if (
      !Number.isFinite(prev) ||
      !Number.isFinite(curr) ||
      prev <= 0 ||
      curr <= 0
    ) {
      throw new RangeError(
        'All prices must be strictly positive and finite for simple returns.'
      );
    }
    returns[i - 1] = curr / prev - 1;
  }
  return returns;
}

export function computeLogReturns(prices: number[]): number[] {
  if (prices.length < 2) {
    return [];
  }
  for (let i = 0; i < prices.length; i += 1) {
    if (!Number.isFinite(prices[i]) || prices[i] <= 0) {
      throw new RangeError(
        'Prices must be strictly positive and finite for log returns.'
      );
    }
  }
  const returns = new Array<number>(prices.length - 1);
  for (let i = 1; i < prices.length; i += 1) {
    returns[i - 1] = Math.log(prices[i] / prices[i - 1]);
  }
  return returns;
}

export function computeCumulativeReturns(
  returns: number[],
  isLog = false
): number[] {
  if (returns.length === 0) {
    return [];
  }
  const cumulative = new Array<number>(returns.length);
  if (isLog) {
    let runningLogSum = 0;
    for (let i = 0; i < returns.length; i += 1) {
      runningLogSum += returns[i];
      cumulative[i] = Math.exp(runningLogSum) - 1;
    }
    return cumulative;
  }

  let wealth = 1;
  for (let i = 0; i < returns.length; i += 1) {
    wealth *= 1 + returns[i];
    cumulative[i] = wealth - 1;
  }
  return cumulative;
}

export function computeAnnualizedReturn(
  prices: number[],
  periodsPerYear = 252
): number {
  if (
    prices.length < 2 ||
    !Number.isFinite(periodsPerYear) ||
    periodsPerYear <= 0
  ) {
    return 0;
  }
  const first = prices[0];
  const last = prices[prices.length - 1];
  if (
    !Number.isFinite(first) ||
    !Number.isFinite(last) ||
    first <= 0 ||
    last <= 0
  ) {
    return 0;
  }
  const n = prices.length - 1;
  return Math.pow(last / first, periodsPerYear / n) - 1;
}

export function computeRollingSMA(
  prices: number[],
  window: number
): (number | null)[] {
  if (!Number.isInteger(window) || window <= 0) {
    return prices.map(() => null);
  }
  const result = new Array<number | null>(prices.length);
  for (let i = 0; i < prices.length; i += 1) {
    if (i < window - 1) {
      result[i] = null;
      continue;
    }
    let sum = 0;
    for (let k = i - window + 1; k <= i; k += 1) {
      sum += prices[k];
    }
    result[i] = sum / window;
  }
  return result;
}

export function computeRollingVolatility(
  logReturns: number[],
  window = 21,
  periodsPerYear = 252
): (number | null)[] {
  if (
    !Number.isInteger(window) ||
    window < 2 ||
    !Number.isFinite(periodsPerYear) ||
    periodsPerYear <= 0
  ) {
    return logReturns.map(() => null);
  }
  const result = new Array<number | null>(logReturns.length);
  for (let i = 0; i < logReturns.length; i += 1) {
    if (i < window - 1) {
      result[i] = null;
      continue;
    }
    const slice = logReturns.slice(i - window + 1, i + 1);
    result[i] = isConstantSeries(slice)
      ? 0
      : computeAnnualizedVolatility(slice, periodsPerYear);
  }
  return result;
}
