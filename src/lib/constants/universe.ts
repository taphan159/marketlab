import type { AssetMetadata } from '@/lib/db/types';

export interface LabLink {
  id: 'risk' | 'dcf' | 'macro' | 'python';
  href: '/labs/risk' | '/labs/dcf' | '/labs/macro' | '/labs/python';
  title: string;
  shortTitle: string;
  supportsSymbol: boolean;
  descriptionExplorer: string;
  descriptionAnalyst: string;
}

export const CORE_UNIVERSE: readonly AssetMetadata[] = [
  {
    symbol: 'SPY',
    name: 'SPDR S&P 500 ETF Trust',
    assetClass: 'etf',
    sector: 'Broad Market',
    exchange: 'NYSE Arca',
    currency: 'USD',
    description:
      'Exchange-traded fund tracking the S&P 500 large-cap US equity benchmark, widely used as the market portfolio proxy in CAPM.',
    isBenchmark: true,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    assetClass: 'etf',
    sector: 'Technology / Nasdaq-100',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Exchange-traded fund tracking the Nasdaq-100 Index, concentrated in large-cap technology and growth-oriented non-financial companies.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    assetClass: 'equity',
    sector: 'Technology',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Consumer hardware, operating system, and digital services company generating recurring ecosystem cash flows globally.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    assetClass: 'equity',
    sector: 'Semiconductors',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Accelerated computing and GPU semiconductor designer powering data center AI training, inference, and graphics workloads.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    assetClass: 'equity',
    sector: 'Technology',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Enterprise cloud infrastructure, productivity software, and developer platform provider with diversified subscription revenue.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com, Inc.',
    assetClass: 'equity',
    sector: 'Consumer Discretionary',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Global e-commerce marketplace, cloud computing (AWS), and digital advertising platform.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'JPM',
    name: 'JPMorgan Chase & Co.',
    assetClass: 'equity',
    sector: 'Financials',
    exchange: 'NYSE',
    currency: 'USD',
    description:
      'Diversified US banking institution spanning consumer banking, commercial lending, investment banking, and asset management.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'JNJ',
    name: 'Johnson & Johnson',
    assetClass: 'equity',
    sector: 'Healthcare',
    exchange: 'NYSE',
    currency: 'USD',
    description:
      'Multinational pharmaceutical and medical technology company characterized by defensive healthcare cash flows and lower market beta.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'XOM',
    name: 'Exxon Mobil Corporation',
    assetClass: 'equity',
    sector: 'Energy',
    exchange: 'NYSE',
    currency: 'USD',
    description:
      'Integrated oil, natural gas, refining, and chemical producer whose returns respond to global energy demand and commodity cycles.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'TSLA',
    name: 'Tesla, Inc.',
    assetClass: 'equity',
    sector: 'Consumer Discretionary',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Electric vehicle, battery storage, and energy software manufacturer known for high realized volatility and high equity beta.',
    isBenchmark: false,
    dcfEligible: true,
    dcfFundamentals: null,
  },
  {
    symbol: 'TLT',
    name: 'iShares 20+ Year Treasury Bond ETF',
    assetClass: 'bond',
    sector: 'Fixed Income',
    exchange: 'NASDAQ',
    currency: 'USD',
    description:
      'Long-duration US Treasury bond ETF whose price moves inversely to long-term interest rates due to high modified duration.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'GLD',
    name: 'SPDR Gold Shares',
    assetClass: 'commodity',
    sector: 'Precious Metals',
    exchange: 'NYSE Arca',
    currency: 'USD',
    description:
      'Physically backed gold ETF used to study real-asset diversification, inflation hedging, and low equity correlation.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'BTC-USD',
    name: 'Bitcoin',
    assetClass: 'crypto',
    sector: 'Digital Assets',
    exchange: 'Crypto',
    currency: 'USD',
    description:
      'Decentralized digital asset exhibiting elevated volatility, heavy-tailed daily returns, and distinct risk-return dynamics.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'FEDFUNDS',
    name: 'Federal Funds Effective Rate',
    assetClass: 'macro',
    sector: 'Monetary Policy',
    exchange: 'FRED',
    currency: 'USD',
    description:
      'Overnight interbank lending rate influenced by Federal Reserve monetary policy decisions, serving as a short-term risk-free anchor.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
  {
    symbol: 'DGS10',
    name: '10-Year Treasury Constant Maturity Rate',
    assetClass: 'macro',
    sector: 'Interest Rates',
    exchange: 'FRED',
    currency: 'USD',
    description:
      'Benchmark 10-year US Treasury yield reflecting long-term growth expectations, inflation premia, and discount-rate benchmarks.',
    isBenchmark: false,
    dcfEligible: false,
    dcfFundamentals: null,
  },
];

export const BENCHMARK_SYMBOL = 'SPY' as const;

export const EQUITY_SYMBOLS: readonly string[] = CORE_UNIVERSE.filter(
  (asset) => asset.assetClass === 'equity'
).map((asset) => asset.symbol);

export const TRADEABLE_SYMBOLS: readonly string[] = CORE_UNIVERSE.filter(
  (asset) => asset.assetClass !== 'macro'
).map((asset) => asset.symbol);

export const MACRO_SERIES_IDS: readonly string[] = CORE_UNIVERSE.filter(
  (asset) => asset.assetClass === 'macro'
).map((asset) => asset.symbol);

export const LAB_LINKS: readonly LabLink[] = [
  {
    id: 'risk',
    href: '/labs/risk',
    title: 'Stats & Math Lab',
    shortTitle: 'Risk & CAPM',
    supportsSymbol: true,
    descriptionExplorer:
      'Explore return histograms, tail risk (VaR/CVaR), and how a stock moves relative to the S&P 500.',
    descriptionAnalyst:
      'Inspect empirical log-return distributions vs. Normal density, Fisher-Pearson moments, VaR/CVaR quantiles, and CAPM OLS diagnostics.',
  },
  {
    id: 'dcf',
    href: '/labs/dcf',
    title: 'Finance Valuation Lab',
    shortTitle: 'DCF Valuation',
    supportsSymbol: true,
    descriptionExplorer:
      'Adjust growth, margins, and discount rates to estimate what a business is worth per share.',
    descriptionAnalyst:
      'Model unlevered FCFF projections, Gordon Growth terminal value, EV-to-equity bridge, margin of safety, and 2D WACC-vs-g sensitivity.',
  },
  {
    id: 'macro',
    href: '/labs/macro',
    title: 'Economics & Macro Lab',
    shortTitle: 'Macro & Bonds',
    supportsSymbol: false,
    descriptionExplorer:
      'Visualize US Treasury yield curves, Fed rate spreads, and how bond prices react when interest rates change.',
    descriptionAnalyst:
      'Analyze multi-regime CMT yield curves, Fed Funds–10Y term spreads, Macaulay/Modified duration, convexity, and yield shock curves.',
  },
  {
    id: 'python',
    href: '/labs/python',
    title: 'Data Science Sandbox',
    shortTitle: 'Python Lab',
    supportsSymbol: true,
    descriptionExplorer:
      'Run real Python, NumPy, and pandas analysis directly in your browser on 5-year historical market data.',
    descriptionAnalyst:
      'Execute client-side WebAssembly Python (Pyodide) scripts against hydrated 5Y DataFrames (df & prices_df) for rolling vol, correlations, and backtests.',
  },
];

export function findUniverseAsset(symbol: string): AssetMetadata | undefined {
  const normalized = symbol.trim().toUpperCase();
  if (!normalized) {
    return undefined;
  }
  return CORE_UNIVERSE.find(
    (asset) => asset.symbol.toUpperCase() === normalized
  );
}
