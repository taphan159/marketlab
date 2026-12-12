import {
  BENCHMARK_SYMBOL,
  CORE_UNIVERSE,
  TRADEABLE_SYMBOLS,
} from '@/lib/constants/universe';
import {
  readSeedAssets,
  readSeedBars,
  readSeedMacroMap,
  readSeedYieldCurves,
} from '@/lib/market-data/seed-provider';
import {
  computeAnnualizedReturn,
  computeAnnualizedVolatility,
  computeLogReturns,
  computeMaxDrawdown,
  computeOlsCapm,
  computeSharpeRatio,
} from '@/lib/quant';
import { getSupabaseClient } from './client';
import type {
  AssetMetadata,
  AssetRiskSummary,
  DataSourceMode,
  DcfFundamentals,
  MacroLabData,
  MacroPoint,
  MacroSnapshotSummary,
  MarketOverviewData,
  MultiTickerPriceFrame,
  OhlcvBar,
  TickerDetailData,
  TickerSummary,
  YieldCurveSnapshot,
} from './types';

interface AssetRow {
  symbol: string;
  name: string;
  asset_class: AssetMetadata['assetClass'];
  sector: string;
  exchange: string;
  currency: string;
  description: string;
  is_benchmark: boolean;
  dcf_eligible: boolean;
  dcf_fundamentals: DcfFundamentals | null;
}

interface EodPriceRow {
  trade_date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adj_close: number;
  volume: number;
  daily_return: number | null;
  anomaly_flag: boolean;
  anomaly_reason: string | null;
}

interface MacroSeriesRow {
  series_id: string;
  obs_date: string;
  value: number;
  unit: string;
  anomaly_flag: boolean;
  anomaly_reason: string | null;
}

function alignLogReturns(
  assetBars: OhlcvBar[],
  benchmarkBars: OhlcvBar[]
): { assetReturns: number[]; benchmarkReturns: number[] } {
  const benchMap = new Map<string, number>();
  for (const bar of benchmarkBars) {
    benchMap.set(bar.date, bar.adjClose);
  }
  const pairedAssetPrices: number[] = [];
  const pairedBenchPrices: number[] = [];
  for (const bar of assetBars) {
    const bPrice = benchMap.get(bar.date);
    if (bPrice !== undefined && bPrice > 0 && bar.adjClose > 0) {
      pairedAssetPrices.push(bar.adjClose);
      pairedBenchPrices.push(bPrice);
    }
  }
  if (pairedAssetPrices.length < 3) {
    return { assetReturns: [], benchmarkReturns: [] };
  }
  return {
    assetReturns: computeLogReturns(pairedAssetPrices),
    benchmarkReturns: computeLogReturns(pairedBenchPrices),
  };
}

export function computeAssetRiskSummary(
  symbol: string,
  bars: OhlcvBar[],
  benchmarkBars: OhlcvBar[],
  riskFreeRateAnnual = 0.0375
): AssetRiskSummary {
  if (bars.length === 0) {
    return {
      symbol,
      lastPrice: 0,
      prevPrice: 0,
      change1D: 0,
      return1D: 0,
      return1Y: 0,
      annualizedReturn: 0,
      annualizedVolatility: 0,
      sharpeRatio: 0,
      maxDrawdown: 0,
      betaVsSpy: symbol === BENCHMARK_SYMBOL ? 1 : null,
    };
  }

  const adjPrices = bars.map((b) => b.adjClose);
  const lastPrice = adjPrices[adjPrices.length - 1];
  const prevPrice =
    adjPrices.length > 1 ? adjPrices[adjPrices.length - 2] : lastPrice;
  const change1D = lastPrice - prevPrice;
  const return1D = prevPrice > 0 ? lastPrice / prevPrice - 1 : 0;

  const idx1Y = Math.max(0, adjPrices.length - 1 - 252);
  const base1Y = adjPrices[idx1Y];
  const return1Y = base1Y > 0 ? lastPrice / base1Y - 1 : 0;

  const logReturns = adjPrices.length >= 2 ? computeLogReturns(adjPrices) : [];
  const annualizedReturn = computeAnnualizedReturn(adjPrices, 252);
  const annualizedVolatility = computeAnnualizedVolatility(logReturns, 252);
  const sharpeRatio = computeSharpeRatio(logReturns, riskFreeRateAnnual, 252);
  const { maxDrawdown } = computeMaxDrawdown(adjPrices);

  let betaVsSpy: number | null = null;
  if (symbol === BENCHMARK_SYMBOL) {
    betaVsSpy = 1;
  } else if (benchmarkBars.length >= 3) {
    const aligned = alignLogReturns(bars, benchmarkBars);
    if (aligned.assetReturns.length >= 3) {
      betaVsSpy = computeOlsCapm(
        aligned.assetReturns,
        aligned.benchmarkReturns
      ).beta;
    }
  }

  return {
    symbol,
    lastPrice,
    prevPrice,
    change1D,
    return1D,
    return1Y,
    annualizedReturn,
    annualizedVolatility,
    sharpeRatio,
    maxDrawdown,
    betaVsSpy,
  };
}

async function fetchAssetsFromSupabase(): Promise<AssetMetadata[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('assets')
      .select(
        'symbol, name, asset_class, sector, exchange, currency, description, is_benchmark, dcf_eligible, dcf_fundamentals'
      )
      .order('symbol', { ascending: true });
    if (error || !data || data.length === 0) return null;

    const orderMap = new Map(CORE_UNIVERSE.map((a, idx) => [a.symbol, idx]));
    const mapped: AssetMetadata[] = (data as AssetRow[]).map((row) => ({
      symbol: row.symbol,
      name: row.name,
      assetClass: row.asset_class,
      sector: row.sector,
      exchange: row.exchange,
      currency: row.currency,
      description: row.description,
      isBenchmark: row.is_benchmark,
      dcfEligible: row.dcf_eligible,
      dcfFundamentals: row.dcf_fundamentals,
    }));

    return mapped.sort(
      (a, b) =>
        (orderMap.get(a.symbol) ?? 999) - (orderMap.get(b.symbol) ?? 999)
    );
  } catch {
    return null;
  }
}

async function fetchBarsFromSupabase(symbol: string): Promise<OhlcvBar[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('eod_prices')
      .select(
        'trade_date, open, high, low, close, adj_close, volume, daily_return, anomaly_flag, anomaly_reason'
      )
      .eq('symbol', symbol)
      .order('trade_date', { ascending: true })
      .limit(3000);
    if (error || !data || data.length === 0) return null;

    return (data as EodPriceRow[]).map((row) => ({
      date: row.trade_date,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      adjClose: row.adj_close,
      volume: row.volume,
      dailyReturn: row.daily_return,
      anomalyFlag: row.anomaly_flag,
      anomalyReason: row.anomaly_reason,
    }));
  } catch {
    return null;
  }
}

async function fetchMacroFromSupabase(
  seriesId: string
): Promise<MacroPoint[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from('macro_series')
      .select(
        'series_id, obs_date, value, unit, anomaly_flag, anomaly_reason'
      )
      .eq('series_id', seriesId)
      .order('obs_date', { ascending: true })
      .limit(3000);
    if (error || !data || data.length === 0) return null;

    return (data as MacroSeriesRow[]).map((row) => ({
      seriesId: row.series_id,
      date: row.obs_date,
      value: row.value,
      unit: 'percent',
      anomalyFlag: row.anomaly_flag,
      anomalyReason: row.anomaly_reason,
    }));
  } catch {
    return null;
  }
}

async function loadBarsWithSource(
  symbol: string
): Promise<{ bars: OhlcvBar[]; dataSource: DataSourceMode }> {
  const dbBars = await fetchBarsFromSupabase(symbol);
  if (dbBars && dbBars.length > 0) {
    return { bars: dbBars, dataSource: 'supabase' };
  }
  return { bars: readSeedBars(symbol), dataSource: 'seed' };
}

export async function getAssetList(): Promise<{
  assets: AssetMetadata[];
  dataSource: DataSourceMode;
}> {
  const dbAssets = await fetchAssetsFromSupabase();
  if (dbAssets && dbAssets.length > 0) {
    return { assets: dbAssets, dataSource: 'supabase' };
  }
  return { assets: readSeedAssets(), dataSource: 'seed' };
}

export async function getMacroData(): Promise<MacroLabData> {
  const [dbFed, dbDgs10] = await Promise.all([
    fetchMacroFromSupabase('FEDFUNDS'),
    fetchMacroFromSupabase('DGS10'),
  ]);
  const seedMacro = readSeedMacroMap();
  const dataSource: DataSourceMode =
    dbFed && dbDgs10 ? 'supabase' : 'seed';
  const fedFunds = dbFed ?? seedMacro.FEDFUNDS ?? [];
  const dgs10 = dbDgs10 ?? seedMacro.DGS10 ?? [];

  const dgsMap = new Map(dgs10.map((p) => [p.date, p.value]));
  const spreadSeries: MacroLabData['spreadSeries'] = [];
  for (const ff of fedFunds) {
    const tenY = dgsMap.get(ff.date);
    if (tenY !== undefined) {
      spreadSeries.push({
        date: ff.date,
        fedFunds: ff.value,
        dgs10: tenY,
        spread: Number((tenY - ff.value).toFixed(4)),
      });
    }
  }

  const yieldCurves: YieldCurveSnapshot[] = readSeedYieldCurves();

  return {
    dataSource,
    fedFunds,
    dgs10,
    spreadSeries,
    yieldCurves,
  };
}

export async function getMultiTickerPrices(
  symbols: string[] = [...TRADEABLE_SYMBOLS]
): Promise<MultiTickerPriceFrame> {
  const loaded = await Promise.all(
    symbols.map(async (sym) => {
      const normalized = sym.trim().toUpperCase();
      const { bars } = await loadBarsWithSource(normalized);
      return { symbol: normalized, bars };
    })
  );

  const nonEmpty = loaded.filter((item) => item.bars.length > 0);
  if (nonEmpty.length === 0) {
    return { dates: [], series: {} };
  }

  // Intersect dates across all requested tickers so pandas correlation aligns cleanly
  let commonDates = new Set(nonEmpty[0].bars.map((b) => b.date));
  for (let i = 1; i < nonEmpty.length; i += 1) {
    const nextDates = new Set(nonEmpty[i].bars.map((b) => b.date));
    commonDates = new Set([...commonDates].filter((d) => nextDates.has(d)));
  }

  const dates = [...commonDates].sort((a, b) => a.localeCompare(b));
  const series: Record<string, number[]> = {};
  for (const item of nonEmpty) {
    const byDate = new Map(item.bars.map((b) => [b.date, b.adjClose]));
    series[item.symbol] = dates.map((d) => byDate.get(d) ?? 0);
  }

  return { dates, series };
}

export async function getMarketOverview(options?: {
  includeMultiTickerPrices?: boolean;
}): Promise<MarketOverviewData> {
  const [{ assets, dataSource: assetSource }, macroData] = await Promise.all([
    getAssetList(),
    getMacroData(),
  ]);

  const latestFed =
    macroData.fedFunds[macroData.fedFunds.length - 1] ?? {
      date: '2026-12-11',
      value: 3.75,
    };
  const latestDgs10 =
    macroData.dgs10[macroData.dgs10.length - 1] ?? {
      date: '2026-12-11',
      value: 4.28,
    };

  const currentCurve =
    macroData.yieldCurves.find((c) => c.regimeId === 'current') ??
    macroData.yieldCurves[0];
  const y10 =
    currentCurve?.points.find((p) => p.tenor === '10Y')?.yieldPercent ??
    latestDgs10.value;
  const y2 =
    currentCurve?.points.find((p) => p.tenor === '2Y')?.yieldPercent ?? 3.92;

  const macroSnapshot: MacroSnapshotSummary = {
    fedFundsLatest: latestFed.value,
    fedFundsDate: latestFed.date,
    dgs10Latest: latestDgs10.value,
    dgs10Date: latestDgs10.date,
    spread10YFedFunds: Number((latestDgs10.value - latestFed.value).toFixed(2)),
    spread10Y2Y: Number((y10 - y2).toFixed(2)),
  };

  const riskFreeRate = latestFed.value / 100;
  const tradeableAssets = assets.filter((a) => a.assetClass !== 'macro');
  const spyLoaded = await loadBarsWithSource(BENCHMARK_SYMBOL);

  const tickers: TickerSummary[] = [];
  let effectiveSource: DataSourceMode =
    assetSource === 'supabase' && spyLoaded.dataSource === 'supabase'
      ? 'supabase'
      : 'seed';

  const barResults = await Promise.all(
    tradeableAssets.map(async (asset) => {
      if (asset.symbol === BENCHMARK_SYMBOL) {
        return { asset, bars: spyLoaded.bars, dataSource: spyLoaded.dataSource };
      }
      const res = await loadBarsWithSource(asset.symbol);
      return { asset, ...res };
    })
  );

  for (const item of barResults) {
    if (item.dataSource === 'seed') {
      effectiveSource = 'seed';
    }
    const metrics = computeAssetRiskSummary(
      item.asset.symbol,
      item.bars,
      spyLoaded.bars,
      riskFreeRate
    );
    const tail90 = item.bars.slice(-90).map((b) => ({
      date: b.date,
      close: b.adjClose,
    }));
    tickers.push({
      ...item.asset,
      metrics,
      sparkline: tail90,
    });
  }

  const spyBars = spyLoaded.bars;
  const asOfDate =
    spyBars[spyBars.length - 1]?.date ?? latestDgs10.date ?? '2026-12-11';

  const overview: MarketOverviewData = {
    dataSource: effectiveSource,
    asOfDate,
    tickers,
    macroSnapshot,
  };

  if (options?.includeMultiTickerPrices) {
    overview.multiTickerPrices = await getMultiTickerPrices(
      tradeableAssets.map((a) => a.symbol)
    );
  }

  return overview;
}

export async function getTickerHistory(
  rawSymbol: string
): Promise<TickerDetailData | null> {
  const symbol = rawSymbol.trim().toUpperCase();
  if (!symbol) return null;

  const { assets } = await getAssetList();
  const asset = assets.find((a) => a.symbol.toUpperCase() === symbol);
  if (!asset || asset.assetClass === 'macro') {
    return null;
  }

  const [{ bars, dataSource }, spyLoaded, macroData] = await Promise.all([
    loadBarsWithSource(asset.symbol),
    asset.symbol === BENCHMARK_SYMBOL
      ? Promise.resolve(null)
      : loadBarsWithSource(BENCHMARK_SYMBOL),
    getMacroData(),
  ]);

  if (bars.length === 0) {
    return null;
  }

  const benchBars = spyLoaded ? spyLoaded.bars : bars;
  const latestFed =
    macroData.fedFunds[macroData.fedFunds.length - 1]?.value ?? 3.75;
  const metrics = computeAssetRiskSummary(
    asset.symbol,
    bars,
    benchBars,
    latestFed / 100
  );

  return {
    dataSource,
    asset,
    bars,
    metrics,
    benchmarkBars: benchBars.map((b) => ({
      date: b.date,
      adjClose: b.adjClose,
    })),
  };
}
