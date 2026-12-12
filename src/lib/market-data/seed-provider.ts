import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  AssetMetadata,
  MacroPoint,
  OhlcvBar,
  YieldCurveSnapshot,
} from '@/lib/db/types';
import type { MacroDataProvider, MarketDataProvider } from './provider';

function resolveSeedPath(...segments: string[]): string {
  return path.join(process.cwd(), 'data', 'seed', ...segments);
}

const priceCache = new Map<string, OhlcvBar[]>();
let assetCache: AssetMetadata[] | null = null;
let macroCache: Record<string, MacroPoint[]> | null = null;
let yieldCurveCache: YieldCurveSnapshot[] | null = null;

export function readSeedAssets(): AssetMetadata[] {
  if (assetCache) {
    return assetCache;
  }
  const filePath = resolveSeedPath('assets.json');
  const raw = fs.readFileSync(filePath, 'utf-8');
  assetCache = JSON.parse(raw) as AssetMetadata[];
  return assetCache;
}

export function readSeedBars(symbol: string): OhlcvBar[] {
  const normalized = symbol.trim().toUpperCase();
  const cached = priceCache.get(normalized);
  if (cached) {
    return cached;
  }
  const filePath = resolveSeedPath('prices', `${normalized}.json`);
  if (!fs.existsSync(filePath)) {
    return [];
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  const bars = (JSON.parse(raw) as OhlcvBar[]).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  priceCache.set(normalized, bars);
  return bars;
}

export function readSeedMacroMap(): Record<string, MacroPoint[]> {
  if (macroCache) {
    return macroCache;
  }
  const filePath = resolveSeedPath('macro.json');
  const raw = fs.readFileSync(filePath, 'utf-8');
  macroCache = JSON.parse(raw) as Record<string, MacroPoint[]>;
  return macroCache;
}

export function readSeedYieldCurves(): YieldCurveSnapshot[] {
  if (yieldCurveCache) {
    return yieldCurveCache;
  }
  const filePath = resolveSeedPath('yield-curves.json');
  const raw = fs.readFileSync(filePath, 'utf-8');
  yieldCurveCache = JSON.parse(raw) as YieldCurveSnapshot[];
  return yieldCurveCache;
}

export class SeedMarketDataProvider implements MarketDataProvider {
  readonly name = 'seed';

  async fetchDailyBars(
    symbol: string,
    startDate?: string,
    endDate?: string
  ): Promise<OhlcvBar[]> {
    const bars = readSeedBars(symbol);
    return bars.filter((bar) => {
      if (startDate && bar.date < startDate) return false;
      if (endDate && bar.date > endDate) return false;
      return true;
    });
  }
}

export class SeedMacroDataProvider implements MacroDataProvider {
  readonly name = 'seed';

  async fetchMacroSeries(
    seriesId: string,
    startDate?: string,
    endDate?: string
  ): Promise<MacroPoint[]> {
    const macroMap = readSeedMacroMap();
    const series = macroMap[seriesId.trim().toUpperCase()] ?? [];
    return series.filter((pt) => {
      if (startDate && pt.date < startDate) return false;
      if (endDate && pt.date > endDate) return false;
      return true;
    });
  }

  async fetchYieldCurves(): Promise<YieldCurveSnapshot[]> {
    return readSeedYieldCurves();
  }
}
