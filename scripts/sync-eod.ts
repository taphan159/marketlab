import {
  CORE_UNIVERSE,
  MACRO_SERIES_IDS,
  TRADEABLE_SYMBOLS,
} from '../src/lib/constants/universe';
import { getSupabaseServiceClient } from '../src/lib/db/client';
import {
  createMacroDataProvider,
  createMarketDataProvider,
  detectPriceAnomalies,
  readSeedAssets,
  type PriceAnomaly,
} from '../src/lib/market-data';

interface CliOptions {
  dryRun: boolean;
  symbols: string[] | null;
}

function parseArgs(argv: string[]): CliOptions {
  let dryRun = false;
  let symbols: string[] | null = null;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--symbols=')) {
      const raw = arg.slice('--symbols='.length);
      const parsed = raw
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      if (parsed.length > 0) {
        symbols = parsed;
      }
    }
  }

  return { dryRun, symbols };
}

async function runSync() {
  const options = parseArgs(process.argv.slice(2));
  const startedAt = new Date().toISOString();
  const equityProvider = createMarketDataProvider();
  const macroProvider = createMacroDataProvider();

  const targetTradeable = options.symbols
    ? options.symbols.filter((s) => TRADEABLE_SYMBOLS.includes(s))
    : [...TRADEABLE_SYMBOLS];
  const targetMacro = options.symbols
    ? options.symbols.filter((s) => MACRO_SERIES_IDS.includes(s))
    : [...MACRO_SERIES_IDS];

  const allAnomalies: PriceAnomaly[] = [];
  let totalPriceRows = 0;
  let totalMacroRows = 0;

  const pricePayload: Array<{
    symbol: string;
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
    source: string;
    updated_at: string;
  }> = [];

  for (const symbol of targetTradeable) {
    const rawBars = await equityProvider.fetchDailyBars(symbol);
    const { bars, anomalies } = detectPriceAnomalies(symbol, rawBars, 0.4);
    totalPriceRows += bars.length;
    allAnomalies.push(...anomalies);

    if (anomalies.length > 0) {
      for (const a of anomalies) {
        console.warn(`[ANOMALY >40%] ${a.symbol} on ${a.date}: ${a.reason}`);
      }
    }

    for (const bar of bars) {
      pricePayload.push({
        symbol,
        trade_date: bar.date,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        adj_close: bar.adjClose,
        volume: bar.volume,
        daily_return: bar.dailyReturn ?? null,
        anomaly_flag: Boolean(bar.anomalyFlag),
        anomaly_reason: bar.anomalyReason ?? null,
        source: equityProvider.name,
        updated_at: startedAt,
      });
    }
  }

  const macroPayload: Array<{
    series_id: string;
    obs_date: string;
    value: number;
    unit: string;
    anomaly_flag: boolean;
    anomaly_reason: string | null;
    source: string;
    updated_at: string;
  }> = [];

  for (const seriesId of targetMacro) {
    const points = await macroProvider.fetchMacroSeries(seriesId);
    totalMacroRows += points.length;
    for (const pt of points) {
      macroPayload.push({
        series_id: seriesId,
        obs_date: pt.date,
        value: pt.value,
        unit: pt.unit,
        anomaly_flag: Boolean(pt.anomalyFlag),
        anomaly_reason: pt.anomalyReason ?? null,
        source: macroProvider.name,
        updated_at: startedAt,
      });
    }
  }

  if (options.dryRun) {
    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          startedAt,
          equityProvider: equityProvider.name,
          macroProvider: macroProvider.name,
          tradeableSymbols: targetTradeable.length,
          macroSeries: targetMacro.length,
          totalPriceRows,
          totalMacroRows,
          anomaliesDetected: allAnomalies.length,
          status: 'ok',
        },
        null,
        2
      )
    );
    return;
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Use --dry-run for offline verification.'
    );
  }

  const assets = readSeedAssets().length > 0 ? readSeedAssets() : CORE_UNIVERSE;
  const assetRows = assets.map((asset) => ({
    symbol: asset.symbol,
    name: asset.name,
    asset_class: asset.assetClass,
    sector: asset.sector,
    exchange: asset.exchange,
    currency: asset.currency,
    description: asset.description,
    is_benchmark: Boolean(asset.isBenchmark),
    dcf_eligible: asset.dcfEligible,
    dcf_fundamentals: asset.dcfFundamentals ?? null,
    updated_at: startedAt,
  }));

  const { error: assetError } = await supabase
    .from('assets')
    .upsert(assetRows, { onConflict: 'symbol' });
  if (assetError) {
    throw new Error(`Failed to upsert assets: ${assetError.message}`);
  }

  const chunkSize = 1000;
  for (let i = 0; i < pricePayload.length; i += chunkSize) {
    const chunk = pricePayload.slice(i, i + chunkSize);
    const { error } = await supabase
      .from('eod_prices')
      .upsert(chunk, { onConflict: 'symbol,trade_date' });
    if (error) {
      throw new Error(`Failed to upsert eod_prices batch: ${error.message}`);
    }
  }

  for (let i = 0; i < macroPayload.length; i += chunkSize) {
    const chunk = macroPayload.slice(i, i + chunkSize);
    const { error } = await supabase
      .from('macro_series')
      .upsert(chunk, { onConflict: 'series_id,obs_date' });
    if (error) {
      throw new Error(`Failed to upsert macro_series batch: ${error.message}`);
    }
  }

  const finishedAt = new Date().toISOString();
  const { error: logError } = await supabase.from('sync_runs').insert({
    started_at: startedAt,
    finished_at: finishedAt,
    status: allAnomalies.length > 0 ? 'partial' : 'success',
    provider: `${equityProvider.name}+${macroProvider.name}`,
    dry_run: false,
    rows_upserted: totalPriceRows + totalMacroRows,
    anomalies_detected: allAnomalies.length,
    notes: `Synced ${targetTradeable.length} price series and ${targetMacro.length} macro series.`,
    details: { anomalies: allAnomalies },
  });
  if (logError) {
    throw new Error(`Failed to record sync_runs entry: ${logError.message}`);
  }

  console.log(
    `EOD sync complete: ${totalPriceRows} price rows, ${totalMacroRows} macro rows upserted (${allAnomalies.length} anomalies flagged).`
  );
}

runSync().catch((error) => {
  console.error(
    'MarketLab EOD sync failed:',
    error instanceof Error ? error.message : error
  );
  process.exitCode = 1;
});
