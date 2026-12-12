import { describe, expect, it } from 'vitest';
import {
  getAssetList,
  getMacroData,
  getMarketOverview,
  getMultiTickerPrices,
  getTickerHistory,
} from '@/lib/db';
import { computeDcfValuation } from '@/lib/quant';

describe('Typed repository offline seed fallback', () => {
  it('returns market overview with 13 tradeable tickers and macro snapshot', async () => {
    const overview = await getMarketOverview();
    expect(overview.dataSource).toBe('seed');
    expect(overview.tickers.length).toBe(13);
    expect(overview.macroSnapshot.fedFundsLatest).toBeGreaterThan(0);
    expect(overview.macroSnapshot.dgs10Latest).toBeGreaterThan(0);

    const nvda = overview.tickers.find((t) => t.symbol === 'NVDA');
    expect(nvda).toBeDefined();
    expect(nvda!.sparkline.length).toBe(90);
    expect(nvda!.metrics.annualizedVolatility).toBeGreaterThan(0.2);
    expect(nvda!.metrics.betaVsSpy).toBeGreaterThan(1.1);
  });

  it('loads case-insensitive ticker history and rejects unknown or macro symbols', async () => {
    const detail = await getTickerHistory('nvda');
    expect(detail).not.toBeNull();
    expect(detail!.asset.symbol).toBe('NVDA');
    expect(detail!.bars.length).toBe(1260);
    expect(detail!.benchmarkBars.length).toBe(1260);

    const unknown = await getTickerHistory('DOESNOTEXIST');
    expect(unknown).toBeNull();

    const macroDirect = await getTickerHistory('FEDFUNDS');
    expect(macroDirect).toBeNull();
  });

  it('loads macro series, yield curves, multi-ticker prices, and calibrated DCF equities', async () => {
    const [macro, frame, { assets }] = await Promise.all([
      getMacroData(),
      getMultiTickerPrices(['SPY', 'NVDA', 'TLT']),
      getAssetList(),
    ]);

    expect(macro.fedFunds.length).toBe(1260);
    expect(macro.dgs10.length).toBe(1260);
    expect(macro.spreadSeries.length).toBe(1260);
    expect(macro.yieldCurves.length).toBe(3);

    expect(frame.dates.length).toBe(1260);
    expect(frame.series.SPY.length).toBe(1260);
    expect(frame.series.NVDA.length).toBe(1260);
    expect(frame.series.TLT.length).toBe(1260);

    const equities = assets.filter((a) => a.dcfEligible);
    expect(equities.length).toBe(8);
    for (const eq of equities) {
      expect(eq.dcfFundamentals).toBeTruthy();
      const detail = await getTickerHistory(eq.symbol);
      const f = eq.dcfFundamentals!;
      const val = computeDcfValuation({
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
        currentPrice: detail!.metrics.lastPrice,
      });
      expect(val.valid).toBe(true);
      expect(val.impliedSharePrice).toBeGreaterThan(0);
    }
  });
});
