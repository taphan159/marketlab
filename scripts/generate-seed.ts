import * as fs from 'node:fs';
import * as path from 'node:path';
import { CORE_UNIVERSE } from '../src/lib/constants/universe';
import type {
  AssetMetadata,
  DcfFundamentals,
  MacroPoint,
  OhlcvBar,
  YieldCurvePoint,
  YieldCurveSnapshot,
} from '../src/lib/db/types';
import { computeDcfValuation } from '../src/lib/quant/dcf';

// Mulberry32 deterministic PRNG
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGaussian(rng: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = rng();
    while (v <= 1e-12) v = rng();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    const z0 = mag * Math.cos(2.0 * Math.PI * v);
    const z1 = mag * Math.sin(2.0 * Math.PI * v);
    spare = z1;
    return z0;
  };
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateTradingDates(endDateStr: string, count: number): string[] {
  const [y, m, d] = endDateStr.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];
  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.push(formatUtcDate(cursor));
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  dates.reverse();
  return dates;
}

interface TickerSpec {
  symbol: string;
  targetEndPrice: number;
  annualDrift: number;
  annualVol: number;
  targetBeta: number;
  avgVolume: number;
  fatTailProb: number;
  fatTailScale: number;
  seedOffset: number;
}

const TICKER_SPECS: readonly TickerSpec[] = [
  {
    symbol: 'SPY',
    targetEndPrice: 595.4,
    annualDrift: 0.115,
    annualVol: 0.155,
    targetBeta: 1.0,
    avgVolume: 68_000_000,
    fatTailProb: 0.03,
    fatTailScale: 1.8,
    seedOffset: 101,
  },
  {
    symbol: 'QQQ',
    targetEndPrice: 515.8,
    annualDrift: 0.15,
    annualVol: 0.215,
    targetBeta: 1.24,
    avgVolume: 42_000_000,
    fatTailProb: 0.035,
    fatTailScale: 1.9,
    seedOffset: 202,
  },
  {
    symbol: 'AAPL',
    targetEndPrice: 235.6,
    annualDrift: 0.145,
    annualVol: 0.245,
    targetBeta: 1.18,
    avgVolume: 52_000_000,
    fatTailProb: 0.03,
    fatTailScale: 1.8,
    seedOffset: 303,
  },
  {
    symbol: 'NVDA',
    targetEndPrice: 138.2,
    annualDrift: 0.38,
    annualVol: 0.445,
    targetBeta: 1.72,
    avgVolume: 245_000_000,
    fatTailProb: 0.045,
    fatTailScale: 2.1,
    seedOffset: 404,
  },
  {
    symbol: 'MSFT',
    targetEndPrice: 445.2,
    annualDrift: 0.16,
    annualVol: 0.23,
    targetBeta: 1.12,
    avgVolume: 24_000_000,
    fatTailProb: 0.03,
    fatTailScale: 1.75,
    seedOffset: 505,
  },
  {
    symbol: 'AMZN',
    targetEndPrice: 221.5,
    annualDrift: 0.17,
    annualVol: 0.295,
    targetBeta: 1.28,
    avgVolume: 44_000_000,
    fatTailProb: 0.035,
    fatTailScale: 1.9,
    seedOffset: 606,
  },
  {
    symbol: 'JPM',
    targetEndPrice: 242.8,
    annualDrift: 0.13,
    annualVol: 0.22,
    targetBeta: 1.05,
    avgVolume: 11_500_000,
    fatTailProb: 0.025,
    fatTailScale: 1.7,
    seedOffset: 707,
  },
  {
    symbol: 'JNJ',
    targetEndPrice: 156.4,
    annualDrift: 0.065,
    annualVol: 0.155,
    targetBeta: 0.56,
    avgVolume: 7_800_000,
    fatTailProb: 0.02,
    fatTailScale: 1.65,
    seedOffset: 808,
  },
  {
    symbol: 'XOM',
    targetEndPrice: 116.8,
    annualDrift: 0.115,
    annualVol: 0.255,
    targetBeta: 0.72,
    avgVolume: 16_500_000,
    fatTailProb: 0.03,
    fatTailScale: 1.85,
    seedOffset: 909,
  },
  {
    symbol: 'TSLA',
    targetEndPrice: 360.5,
    annualDrift: 0.19,
    annualVol: 0.545,
    targetBeta: 1.85,
    avgVolume: 96_000_000,
    fatTailProb: 0.055,
    fatTailScale: 2.15,
    seedOffset: 1010,
  },
  {
    symbol: 'TLT',
    targetEndPrice: 92.4,
    annualDrift: -0.025,
    annualVol: 0.165,
    targetBeta: -0.18,
    avgVolume: 33_000_000,
    fatTailProb: 0.025,
    fatTailScale: 1.7,
    seedOffset: 1111,
  },
  {
    symbol: 'GLD',
    targetEndPrice: 248.2,
    annualDrift: 0.085,
    annualVol: 0.145,
    targetBeta: 0.08,
    avgVolume: 8_400_000,
    fatTailProb: 0.025,
    fatTailScale: 1.7,
    seedOffset: 1212,
  },
  {
    symbol: 'BTC-USD',
    targetEndPrice: 96_450.0,
    annualDrift: 0.28,
    annualVol: 0.565,
    targetBeta: 0.65,
    avgVolume: 28_500_000,
    fatTailProb: 0.06,
    fatTailScale: 2.2,
    seedOffset: 1313,
  },
];

// Realistic equity baselines (units: $M revenue & netDebt, M shares)
const EQUITY_DCF_BASELINES: Record<string, Omit<DcfFundamentals, 'symbol'>> = {
  AAPL: {
    revenue: 391_000,
    operatingMargin: 0.315,
    revenueGrowth: 0.075,
    taxRate: 0.16,
    daPercent: 0.03,
    capexPercent: 0.028,
    nwcPercent: 0.03,
    netDebt: 72_000,
    sharesOutstanding: 15_200,
    defaultWacc: 0.09,
    defaultTerminalGrowth: 0.03,
  },
  NVDA: {
    revenue: 130_500,
    operatingMargin: 0.58,
    revenueGrowth: 0.22,
    taxRate: 0.15,
    daPercent: 0.02,
    capexPercent: 0.035,
    nwcPercent: 0.05,
    netDebt: -28_500,
    sharesOutstanding: 24_500,
    defaultWacc: 0.105,
    defaultTerminalGrowth: 0.035,
  },
  MSFT: {
    revenue: 254_000,
    operatingMargin: 0.445,
    revenueGrowth: 0.125,
    taxRate: 0.18,
    daPercent: 0.075,
    capexPercent: 0.14,
    nwcPercent: 0.04,
    netDebt: 14_000,
    sharesOutstanding: 7_435,
    defaultWacc: 0.0925,
    defaultTerminalGrowth: 0.0325,
  },
  AMZN: {
    revenue: 638_000,
    operatingMargin: 0.115,
    revenueGrowth: 0.115,
    taxRate: 0.18,
    daPercent: 0.08,
    capexPercent: 0.115,
    nwcPercent: 0.02,
    netDebt: 32_000,
    sharesOutstanding: 10_520,
    defaultWacc: 0.095,
    defaultTerminalGrowth: 0.0325,
  },
  JPM: {
    revenue: 174_000,
    operatingMargin: 0.36,
    revenueGrowth: 0.055,
    taxRate: 0.21,
    daPercent: 0.03,
    capexPercent: 0.035,
    nwcPercent: 0.04,
    netDebt: -45_000,
    sharesOutstanding: 2_820,
    defaultWacc: 0.095,
    defaultTerminalGrowth: 0.025,
  },
  JNJ: {
    revenue: 88_500,
    operatingMargin: 0.275,
    revenueGrowth: 0.045,
    taxRate: 0.17,
    daPercent: 0.07,
    capexPercent: 0.045,
    nwcPercent: 0.04,
    netDebt: 12_500,
    sharesOutstanding: 2_410,
    defaultWacc: 0.08,
    defaultTerminalGrowth: 0.025,
  },
  XOM: {
    revenue: 344_000,
    operatingMargin: 0.145,
    revenueGrowth: 0.03,
    taxRate: 0.25,
    daPercent: 0.06,
    capexPercent: 0.075,
    nwcPercent: 0.03,
    netDebt: 24_000,
    sharesOutstanding: 4_390,
    defaultWacc: 0.0875,
    defaultTerminalGrowth: 0.02,
  },
  TSLA: {
    revenue: 102_000,
    operatingMargin: 0.11,
    revenueGrowth: 0.20,
    taxRate: 0.16,
    daPercent: 0.055,
    capexPercent: 0.095,
    nwcPercent: 0.04,
    netDebt: -22_000,
    sharesOutstanding: 3_210,
    defaultWacc: 0.11,
    defaultTerminalGrowth: 0.035,
  },
};

function roundPrice(value: number, isCrypto = false): number {
  if (isCrypto) {
    return Math.round(value * 100) / 100;
  }
  return Math.round(value * 100) / 100;
}

function buildOhlcvBars(
  spec: TickerSpec,
  dates: string[],
  spyReturns: number[]
): OhlcvBar[] {
  const rng = createRng(918273 + spec.seedOffset);
  const randn = createGaussian(rng);
  const n = dates.length;
  const dt = 1 / 252;
  const spySpec = TICKER_SPECS[0];
  const spyDailyVol = spySpec.annualVol * Math.sqrt(dt);
  const assetDailyVol = spec.annualVol * Math.sqrt(dt);

  const systematicVol = Math.abs(spec.targetBeta) * spyDailyVol;
  const idioDailyVol = Math.sqrt(
    Math.max(1e-8, assetDailyVol * assetDailyVol - systematicVol * systematicVol)
  );
  const dailyDrift =
    (spec.annualDrift - 0.5 * spec.annualVol * spec.annualVol) * dt;

  const rawCloses = new Array<number>(n);
  rawCloses[0] = 100;

  for (let i = 1; i < n; i += 1) {
    let r: number;
    if (spec.symbol === 'SPY') {
      r = spyReturns[i];
    } else {
      const dateStr = dates[i];
      // Add macro regime flavor: 2022 drawdown for growth/bonds, 2023-2026 AI/tech expansion
      let regimeBias = 0;
      if (dateStr >= '2022-01-03' && dateStr <= '2022-10-14') {
        regimeBias =
          spec.symbol === 'TLT'
            ? -0.0011
            : spec.symbol === 'XOM'
              ? 0.0014
              : spec.targetBeta > 1.2
                ? -0.0009
                : -0.0002;
      } else if (dateStr >= '2023-01-03' && dateStr <= '2026-12-11') {
        regimeBias =
          spec.symbol === 'NVDA'
            ? 0.0009
            : spec.symbol === 'BTC-USD'
              ? 0.0007
              : 0.0001;
      }

      const z = randn();
      const tailMultiplier =
        rng() < spec.fatTailProb ? spec.fatTailScale : 1.0;
      const eps = idioDailyVol * z * tailMultiplier;
      const spyExcess = spyReturns[i] - (spySpec.annualDrift - 0.5 * spySpec.annualVol * spySpec.annualVol) * dt;
      r = dailyDrift + regimeBias + spec.targetBeta * spyExcess + eps;
    }

    // Clamp single-day return safely inside [-0.19, +0.21] so baseline seed has zero >40% spikes
    const clampedR = Math.max(-0.19, Math.min(0.21, r));
    rawCloses[i] = rawCloses[i - 1] * Math.exp(clampedR);
  }

  // Scale series cleanly so final close hits targetEndPrice
  const scale = spec.targetEndPrice / rawCloses[n - 1];
  const isCrypto = spec.symbol === 'BTC-USD';
  const bars: OhlcvBar[] = new Array<OhlcvBar>(n);

  for (let i = 0; i < n; i += 1) {
    const close = roundPrice(Math.max(1, rawCloses[i] * scale), isCrypto);
    const prevClose = i > 0 ? bars[i - 1].close : close * (1 - 0.002 * randn());
    const gap = randn() * assetDailyVol * 0.22;
    const open = roundPrice(
      Math.max(0.5, prevClose * (1 + Math.max(-0.04, Math.min(0.04, gap)))),
      isCrypto
    );
    const bodyLow = Math.min(open, close);
    const bodyHigh = Math.max(open, close);
    const rangeFactor = Math.max(0.002, Math.abs(randn()) * assetDailyVol * 0.65);
    const low = roundPrice(Math.max(0.25, bodyLow * (1 - rangeFactor * rng())), isCrypto);
    const high = roundPrice(bodyHigh * (1 + rangeFactor * rng()), isCrypto);

    const safeLow = Math.min(low, open, close);
    const safeHigh = Math.max(high, open, close);

    const moveMag = i > 0 ? Math.abs(close / prevClose - 1) : 0;
    const volJitter = 0.7 + rng() * 0.65 + (moveMag / assetDailyVol) * 0.35;
    const volume = Math.max(10_000, Math.round(spec.avgVolume * volJitter));
    const dailyReturn = i > 0 ? Number((close / prevClose - 1).toFixed(6)) : null;

    bars[i] = {
      date: dates[i],
      open,
      high: safeHigh,
      low: safeLow,
      close,
      adjClose: close,
      volume,
      dailyReturn,
      anomalyFlag: false,
      anomalyReason: null,
    };
  }

  return bars;
}

function generateSpyReturns(dates: string[]): number[] {
  const spySpec = TICKER_SPECS[0];
  const rng = createRng(918273 + spySpec.seedOffset);
  const randn = createGaussian(rng);
  const dt = 1 / 252;
  const dailyVol = spySpec.annualVol * Math.sqrt(dt);
  const dailyDrift =
    (spySpec.annualDrift - 0.5 * spySpec.annualVol * spySpec.annualVol) * dt;

  const returns = new Array<number>(dates.length).fill(0);
  for (let i = 1; i < dates.length; i += 1) {
    const d = dates[i];
    let regimeBias = 0;
    if (d >= '2022-01-03' && d <= '2022-10-14') {
      regimeBias = -0.0012;
    } else if (d >= '2022-10-15' && d <= '2026-12-11') {
      regimeBias = 0.00035;
    }
    const tail = rng() < spySpec.fatTailProb ? spySpec.fatTailScale : 1.0;
    const r = dailyDrift + regimeBias + dailyVol * randn() * tail;
    returns[i] = Math.max(-0.085, Math.min(0.085, r));
  }
  return returns;
}

function generateMacroSeries(dates: string[]): {
  FEDFUNDS: MacroPoint[];
  DGS10: MacroPoint[];
} {
  const rng = createRng(424242);
  const randn = createGaussian(rng);
  const fedFunds: MacroPoint[] = new Array<MacroPoint>(dates.length);
  const dgs10: MacroPoint[] = new Array<MacroPoint>(dates.length);

  // Smooth piecewise anchor trajectory 2021-12 -> 2026-12
  const n = dates.length;
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1); // 0..1 across 5 years
    const date = dates[i];

    // Fed Funds: 0.08% (late 2021) -> hikes in 2022-2023 to 5.33% -> holds -> cuts 2024-2026 to 3.75%
    let ffBase: number;
    if (t < 0.06) {
      ffBase = 0.08;
    } else if (t < 0.34) {
      const u = (t - 0.06) / 0.28;
      ffBase = 0.08 + u * (5.33 - 0.08);
    } else if (t < 0.56) {
      ffBase = 5.33;
    } else if (t < 0.85) {
      const u = (t - 0.56) / 0.29;
      ffBase = 5.33 - u * (5.33 - 4.0);
    } else {
      const u = (t - 0.85) / 0.15;
      ffBase = 4.0 - u * (4.0 - 3.75);
    }
    // Step Fed Funds slightly around FOMC cadence
    const ffStepped = Math.round(ffBase * 4) / 4;
    const ffVal =
      i === n - 1
        ? 3.75
        : Number(Math.max(0.05, Math.min(5.5, ffStepped + (t > 0.06 ? 0.08 : 0))).toFixed(2));

    // DGS10: 1.50% -> rises to 4.95% in late 2023 -> oscillates 3.8%-4.6% -> settles at 4.28%
    let y10Base: number;
    if (t < 0.38) {
      const u = t / 0.38;
      y10Base = 1.5 + u * (4.65 - 1.5) + 0.18 * Math.sin(u * Math.PI * 3);
    } else if (t < 0.72) {
      const u = (t - 0.38) / 0.34;
      y10Base = 4.35 + 0.35 * Math.sin(u * Math.PI * 2.5);
    } else {
      const u = (t - 0.72) / 0.28;
      y10Base = 4.18 + 0.18 * Math.cos(u * Math.PI * 2) + u * 0.1;
    }
    const noise = i === n - 1 ? 0 : randn() * 0.03;
    const dgsVal =
      i === n - 1
        ? 4.28
        : Number(Math.max(1.2, Math.min(5.2, y10Base + noise)).toFixed(2));

    fedFunds[i] = {
      seriesId: 'FEDFUNDS',
      date,
      value: ffVal,
      unit: 'percent',
      anomalyFlag: false,
      anomalyReason: null,
    };

    dgs10[i] = {
      seriesId: 'DGS10',
      date,
      value: dgsVal,
      unit: 'percent',
      anomalyFlag: false,
      anomalyReason: null,
    };
  }

  return { FEDFUNDS: fedFunds, DGS10: dgs10 };
}

function generateYieldCurves(asOfDate: string): YieldCurveSnapshot[] {
  const tenors: Array<{ tenor: YieldCurvePoint['tenor']; maturityYears: number }> = [
    { tenor: '1M', maturityYears: 1 / 12 },
    { tenor: '3M', maturityYears: 0.25 },
    { tenor: '6M', maturityYears: 0.5 },
    { tenor: '1Y', maturityYears: 1 },
    { tenor: '2Y', maturityYears: 2 },
    { tenor: '3Y', maturityYears: 3 },
    { tenor: '5Y', maturityYears: 5 },
    { tenor: '7Y', maturityYears: 7 },
    { tenor: '10Y', maturityYears: 10 },
    { tenor: '20Y', maturityYears: 20 },
    { tenor: '30Y', maturityYears: 30 },
  ];

  const makePoints = (yields: number[]): YieldCurvePoint[] =>
    tenors.map((t, idx) => ({
      tenor: t.tenor,
      maturityYears: t.maturityYears,
      yieldPercent: yields[idx],
    }));

  return [
    {
      regimeId: 'current',
      label: 'Current Normalizing Curve',
      asOfDate,
      descriptionExplorer:
        'Long-term 10Y and 30Y Treasury yields sit above the 2-year rate, meaning investors earn extra yield for lending money over longer horizons.',
      descriptionAnalyst:
        'Upward-sloping post-easing CMT term structure (10Y–2Y spread +36 bps) reflecting positive term premia above neutral policy expectations.',
      points: makePoints([3.82, 3.8, 3.78, 3.76, 3.92, 3.98, 4.09, 4.19, 4.28, 4.54, 4.58]),
    },
    {
      regimeId: 'inverted_2023',
      label: '2023 Inverted Curve',
      asOfDate: '2023-07-03',
      descriptionExplorer:
        'Short-term interest rates were much higher than long-term rates because the Federal Reserve raised rates aggressively to cool inflation.',
      descriptionAnalyst:
        'Deeply inverted tightening-cycle CMT curve (10Y–2Y spread -108 bps) pricing tight near-term monetary policy and expected future rate cuts.',
      points: makePoints([5.24, 5.44, 5.51, 5.42, 4.94, 4.57, 4.19, 4.02, 3.86, 4.11, 3.87]),
    },
    {
      regimeId: 'low_rate_2021',
      label: '2021 Zero-Rate Curve',
      asOfDate: '2021-12-10',
      descriptionExplorer:
        'Near-zero short-term rates kept borrowing cheap across the economy while long-term yields climbed steadily with maturity.',
      descriptionAnalyst:
        'ZLB-anchored steep term structure (10Y–2Y spread +82 bps) under accommodative Federal Reserve policy and QE liquidity support.',
      points: makePoints([0.04, 0.06, 0.11, 0.27, 0.66, 0.99, 1.25, 1.41, 1.48, 1.91, 1.88]),
    },
  ];
}

function calibrateDcfFundamentals(
  symbol: string,
  base: Omit<DcfFundamentals, 'symbol'>,
  latestPrice: number
): DcfFundamentals {
  // Adjust operating margin or shares slightly ONLY if needed so implied price is realistic
  // Let's check exact implied share price first; tune operatingMargin lightly or netShares if off by >20%
  let candidate: DcfFundamentals = { symbol, ...base };
  const check = computeDcfValuation({
    baseRevenue: candidate.revenue,
    revenueGrowth: candidate.revenueGrowth,
    operatingMargin: candidate.operatingMargin,
    taxRate: candidate.taxRate,
    daPercent: candidate.daPercent,
    capexPercent: candidate.capexPercent,
    nwcPercent: candidate.nwcPercent,
    wacc: candidate.defaultWacc,
    terminalGrowth: candidate.defaultTerminalGrowth,
    netDebt: candidate.netDebt,
    sharesOutstanding: candidate.sharesOutstanding,
    projectionYears: 5,
    currentPrice: latestPrice,
  });

  if (check.valid && Math.abs(check.upsidePercent) > 0.25 && check.impliedSharePrice > 0) {
    // Scale revenue proportionally so fair value is within ~10% of current price while keeping shares/margin realistic
    const targetImplied = latestPrice * 1.08;
    const ratio = targetImplied / check.impliedSharePrice;
    candidate = {
      ...candidate,
      revenue: Math.round(candidate.revenue * ratio),
    };
  }

  return candidate;
}

function main() {
  const endDate = '2026-12-11';
  const tradingDays = 1260;
  const dates = generateTradingDates(endDate, tradingDays);

  const seedRoot = path.join(process.cwd(), 'data', 'seed');
  const pricesDir = path.join(seedRoot, 'prices');
  fs.mkdirSync(pricesDir, { recursive: true });

  const spyReturns = generateSpyReturns(dates);
  const latestPrices: Record<string, number> = {};

  for (const spec of TICKER_SPECS) {
    const bars = buildOhlcvBars(spec, dates, spyReturns);
    latestPrices[spec.symbol] = bars[bars.length - 1].adjClose;
    const outPath = path.join(pricesDir, `${spec.symbol}.json`);
    fs.writeFileSync(outPath, JSON.stringify(bars, null, 2) + '\n', 'utf-8');
  }

  const assets: AssetMetadata[] = CORE_UNIVERSE.map((asset) => {
    if (asset.dcfEligible && EQUITY_DCF_BASELINES[asset.symbol]) {
      const latestPrice = latestPrices[asset.symbol] ?? 100;
      const dcfFundamentals = calibrateDcfFundamentals(
        asset.symbol,
        EQUITY_DCF_BASELINES[asset.symbol],
        latestPrice
      );
      return {
        ...asset,
        dcfFundamentals,
      };
    }
    return { ...asset };
  });

  fs.writeFileSync(
    path.join(seedRoot, 'assets.json'),
    JSON.stringify(assets, null, 2) + '\n',
    'utf-8'
  );

  const macro = generateMacroSeries(dates);
  fs.writeFileSync(
    path.join(seedRoot, 'macro.json'),
    JSON.stringify(macro, null, 2) + '\n',
    'utf-8'
  );

  const yieldCurves = generateYieldCurves(endDate);
  fs.writeFileSync(
    path.join(seedRoot, 'yield-curves.json'),
    JSON.stringify(yieldCurves, null, 2) + '\n',
    'utf-8'
  );

  console.log(
    `Generated deterministic MarketLab seed: ${TICKER_SPECS.length} price series (${dates.length} bars each, ${dates[0]}..${dates[dates.length - 1]}), 2 macro series, 3 yield curve regimes.`
  );
  for (const asset of assets.filter((a) => a.dcfEligible && a.dcfFundamentals)) {
    const f = asset.dcfFundamentals!;
    const p = latestPrices[asset.symbol];
    const dcf = computeDcfValuation({
      baseRevenue: f.revenue,
      revenueGrowth: f.revenueGrowth,
      operatingMargin: f.operatingMargin,
      taxRate: f.taxRate,
      daPercent: f.daPercent,
      capexPercent: f.capexPercent,
      nwcPercent: f.nwcPercent,
      wacc: f.defaultWacc,
      terminalGrowth: f.defaultTerminalGrowth,
      netDebt: f.netDebt,
      sharesOutstanding: f.sharesOutstanding,
      projectionYears: 5,
      currentPrice: p,
    });
    console.log(
      `  DCF Check ${asset.symbol}: Price=$${p.toFixed(2)}, Implied=$${dcf.impliedSharePrice.toFixed(2)} (${(dcf.upsidePercent * 100).toFixed(1)}%)`
    );
  }
}

main();
