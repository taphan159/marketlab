import type { MacroPoint, YieldCurveSnapshot } from '@/lib/db/types';
import type { MacroDataProvider } from './provider';
import { SeedMacroDataProvider } from './seed-provider';

interface FredObservation {
  date: string;
  value: string;
}

export class FredMacroDataProvider implements MacroDataProvider {
  readonly name = 'fred';
  private readonly apiKey: string;
  private readonly seedFallback = new SeedMacroDataProvider();

  constructor(apiKey: string) {
    if (!apiKey.trim()) {
      throw new Error('FRED_API_KEY is required for FredMacroDataProvider.');
    }
    this.apiKey = apiKey.trim();
  }

  async fetchMacroSeries(
    seriesId: string,
    startDate?: string,
    endDate?: string
  ): Promise<MacroPoint[]> {
    const cleanId = seriesId.trim().toUpperCase();
    const params = new URLSearchParams({
      series_id: cleanId,
      api_key: this.apiKey,
      file_type: 'json',
    });
    if (startDate) params.set('observation_start', startDate);
    if (endDate) params.set('observation_end', endDate);

    const url = `https://api.stlouisfed.org/fred/series/observations?${params.toString()}`;
    const response = await fetch(url, { cache: 'no-store' });

    if (!response.ok) {
      throw new Error(
        `FRED request failed for ${seriesId}: HTTP ${response.status} ${response.statusText}`
      );
    }

    const payload = (await response.json()) as {
      observations?: FredObservation[];
    };
    const observations = Array.isArray(payload?.observations)
      ? payload.observations
      : [];

    const points: MacroPoint[] = [];
    for (const obs of observations) {
      const parsed = Number.parseFloat(obs.value);
      if (!obs.date || !Number.isFinite(parsed)) {
        continue;
      }
      points.push({
        seriesId: cleanId,
        date: obs.date.slice(0, 10),
        value: parsed,
        unit: 'percent',
        anomalyFlag: false,
        anomalyReason: null,
      });
    }

    return points.sort((a, b) => a.date.localeCompare(b.date));
  }

  async fetchYieldCurves(): Promise<YieldCurveSnapshot[]> {
    // Historical regime snapshots + live CMT tenors can fall back cleanly to seed baseline
    return this.seedFallback.fetchYieldCurves();
  }
}
