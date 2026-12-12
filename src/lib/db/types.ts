export type AssetClass = 'equity' | 'etf' | 'bond' | 'commodity' | 'crypto' | 'macro';
export type LearningMode = 'explorer' | 'analyst';
export type ThemeMode = 'light' | 'dark';
export type DataSourceMode = 'supabase' | 'seed';
export type TimeframeRange = '1M' | '6M' | '1Y' | '5Y' | 'MAX';
export type YieldCurveRegimeId = 'current' | 'inverted_2023' | 'low_rate_2021';

/**
 * Units convention: revenue & netDebt in USD millions ($M),
 * sharesOutstanding in millions (M) -> equityValue / sharesOutstanding = exact USD/share.
 * nwcPercent is a decimal fraction of Delta Revenue: dNWC_t = (Rev_t - Rev_{t-1}) * nwcPercent.
 */
export interface DcfFundamentals {
  symbol: string;
  revenue: number;               // USD millions ($M)
  operatingMargin: number;       // decimal e.g. 0.55
  revenueGrowth: number;         // decimal e.g. 0.18
  taxRate: number;               // decimal e.g. 0.16
  daPercent: number;             // decimal of revenue e.g. 0.03
  capexPercent: number;          // decimal of revenue e.g. 0.04
  nwcPercent: number;            // decimal of Delta revenue e.g. 0.05
  netDebt: number;               // USD millions (negative = net cash)
  sharesOutstanding: number;     // millions
  defaultWacc: number;           // decimal e.g. 0.095
  defaultTerminalGrowth: number; // decimal e.g. 0.03
}

export interface AssetMetadata {
  symbol: string;
  name: string;
  assetClass: AssetClass;
  sector: string;
  exchange: string;
  currency: string;
  description: string;
  isBenchmark?: boolean;
  dcfEligible: boolean;
  dcfFundamentals?: DcfFundamentals | null;
}

export interface OhlcvBar {
  date: string; // strict zero-padded YYYY-MM-DD, sorted ascending
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose: number;
  volume: number;
  dailyReturn?: number | null;
  anomalyFlag?: boolean;
  anomalyReason?: string | null;
}

export interface MacroPoint {
  seriesId: string; // 'FEDFUNDS' | 'DGS10' | 'DGS2'
  date: string;     // strict zero-padded YYYY-MM-DD
  value: number;    // percentage points e.g. 4.25 = 4.25%
  unit: 'percent';
  anomalyFlag?: boolean;
  anomalyReason?: string | null;
}

export interface YieldCurvePoint {
  tenor: '1M' | '3M' | '6M' | '1Y' | '2Y' | '3Y' | '5Y' | '7Y' | '10Y' | '20Y' | '30Y';
  maturityYears: number;
  yieldPercent: number;
}

export interface YieldCurveSnapshot {
  regimeId: YieldCurveRegimeId;
  label: string;
  asOfDate: string;
  descriptionExplorer: string;
  descriptionAnalyst: string;
  points: YieldCurvePoint[];
}

export interface AssetRiskSummary {
  symbol: string;
  lastPrice: number;
  prevPrice: number;
  change1D: number;
  return1D: number;
  return1Y: number;
  annualizedReturn: number;
  annualizedVolatility: number;
  sharpeRatio: number;
  maxDrawdown: number; // <= 0 e.g. -0.324
  betaVsSpy: number | null;
}

export interface TickerSummary extends AssetMetadata {
  metrics: AssetRiskSummary;
  sparkline: Array<{ date: string; close: number }>;
}

export interface MacroSnapshotSummary {
  fedFundsLatest: number;
  fedFundsDate: string;
  dgs10Latest: number;
  dgs10Date: string;
  spread10YFedFunds: number; // DGS10 - FEDFUNDS (percentage points)
  spread10Y2Y: number;       // Current 10Y - 2Y yield curve spread
}

export interface MultiTickerPriceFrame {
  dates: string[];
  series: Record<string, number[]>;
}

export interface MarketOverviewData {
  dataSource: DataSourceMode;
  asOfDate: string;
  tickers: TickerSummary[];
  macroSnapshot: MacroSnapshotSummary;
  multiTickerPrices?: MultiTickerPriceFrame;
}

export interface TickerDetailData {
  dataSource: DataSourceMode;
  asset: AssetMetadata;
  bars: OhlcvBar[];
  metrics: AssetRiskSummary;
  benchmarkBars: Array<{ date: string; adjClose: number }>;
}

export interface MacroLabData {
  dataSource: DataSourceMode;
  fedFunds: MacroPoint[];
  dgs10: MacroPoint[];
  spreadSeries: Array<{
    date: string;
    fedFunds: number;
    dgs10: number;
    spread: number;
  }>;
  yieldCurves: YieldCurveSnapshot[];
}
