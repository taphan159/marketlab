import { describe, expect, it } from 'vitest';
import { TRADEABLE_SYMBOLS } from '@/lib/constants/universe';
import type { OhlcvBar } from '@/lib/db/types';
import {
  detectPriceAnomalies,
  readSeedAssets,
  readSeedBars,
  readSeedMacroMap,
  readSeedYieldCurves,
} from '@/lib/market-data';

describe('Market data anomaly detector & seed integrity', () => {
  it('flags single-day price moves exceeding 40% threshold and leaves normal moves unflagged', () => {
    const sampleBars: OhlcvBar[] = [
      {
        date: '2026-01-02',
        open: 100,
        high: 102,
        low: 99,
        close: 100,
        adjClose: 100,
        volume: 1_000_000,
      },
      {
        date: '2026-01-05',
        open: 101,
        high: 105,
        low: 100,
        close: 104,
        adjClose: 104,
        volume: 1_100_000,
      },
      {
        date: '2026-01-06',
        open: 150,
        high: 155,
        low: 148,
        close: 150,
        adjClose: 150, // +44.23% move > 40%
        volume: 3_500_000,
      },
      {
        date: '2026-01-07',
        open: 80,
        high: 85,
        low: 79,
        close: 82,
        adjClose: 82, // -45.33% move > 40%
        volume: 4_000_000,
      },
    ];

    const result = detectPriceAnomalies('TEST', sampleBars, 0.4);
    expect(result.anomalies).toHaveLength(2);
    expect(result.anomalies[0].date).toBe('2026-01-06');
    expect(result.anomalies[1].date).toBe('2026-01-07');
    expect(result.bars[1].anomalyFlag).toBe(false);
    expect(result.bars[2].anomalyFlag).toBe(true);
    expect(result.bars[2].anomalyReason).toContain('40%');
    expect(result.bars[3].anomalyFlag).toBe(true);
  });

  it('provides 15 universe assets and valid 5-year OHLCV seed data with zero >40% spikes', () => {
    const assets = readSeedAssets();
    expect(assets.length).toBeGreaterThanOrEqual(15);

    for (const symbol of TRADEABLE_SYMBOLS) {
      const bars = readSeedBars(symbol);
      expect(bars.length).toBeGreaterThanOrEqual(1200);

      const { anomalies } = detectPriceAnomalies(symbol, bars, 0.4);
      expect(anomalies).toHaveLength(0);

      for (let i = 0; i < bars.length; i += 1) {
        const b = bars[i];
        expect(b.open).toBeGreaterThan(0);
        expect(b.close).toBeGreaterThan(0);
        expect(b.adjClose).toBeGreaterThan(0);
        expect(b.low).toBeLessThanOrEqual(Math.min(b.open, b.close) + 1e-9);
        expect(b.high).toBeGreaterThanOrEqual(Math.max(b.open, b.close) - 1e-9);
        if (i > 0) {
          expect(b.date > bars[i - 1].date).toBe(true);
        }
      }
    }

    const macroMap = readSeedMacroMap();
    expect(macroMap.FEDFUNDS.length).toBeGreaterThanOrEqual(1200);
    expect(macroMap.DGS10.length).toBeGreaterThanOrEqual(1200);

    const curves = readSeedYieldCurves();
    expect(curves).toHaveLength(3);
    for (const curve of curves) {
      expect(curve.points).toHaveLength(11);
    }
  });
});
