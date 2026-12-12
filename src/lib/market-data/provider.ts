import type {
  MacroPoint,
  OhlcvBar,
  YieldCurveSnapshot,
} from '@/lib/db/types';

export interface PriceAnomaly {
  symbol: string;
  date: string;
  prevClose: number;
  currClose: number;
  pctReturn: number;
  reason: string;
}

export interface AnomalyDetectionResult {
  bars: OhlcvBar[];
  anomalies: PriceAnomaly[];
}

export interface MarketDataProvider {
  readonly name: string;
  fetchDailyBars(
    symbol: string,
    startDate?: string,
    endDate?: string
  ): Promise<OhlcvBar[]>;
}

export interface MacroDataProvider {
  readonly name: string;
  fetchMacroSeries(
    seriesId: string,
    startDate?: string,
    endDate?: string
  ): Promise<MacroPoint[]>;
  fetchYieldCurves(): Promise<YieldCurveSnapshot[]>;
}

/**
 * Flags any single-day return exceeding |threshold| (default >40%, i.e., 0.40)
 * and populates dailyReturn, anomalyFlag, and anomalyReason on each bar.
 */
export function detectPriceAnomalies(
  symbol: string,
  bars: OhlcvBar[],
  threshold = 0.4
): AnomalyDetectionResult {
  if (bars.length === 0) {
    return { bars: [], anomalies: [] };
  }

  const sorted = [...bars].sort((a, b) => a.date.localeCompare(b.date));
  const anomalies: PriceAnomaly[] = [];

  const annotated: OhlcvBar[] = sorted.map((bar, idx) => {
    if (idx === 0) {
      return {
        ...bar,
        dailyReturn: bar.dailyReturn ?? null,
        anomalyFlag: Boolean(bar.anomalyFlag),
        anomalyReason: bar.anomalyReason ?? null,
      };
    }

    const prev = sorted[idx - 1];
    const prevPx = prev.adjClose > 0 ? prev.adjClose : prev.close;
    const currPx = bar.adjClose > 0 ? bar.adjClose : bar.close;
    const pctReturn = prevPx > 0 ? currPx / prevPx - 1 : 0;
    const isAnomaly = Math.abs(pctReturn) > threshold;

    let reason = bar.anomalyReason ?? null;
    if (isAnomaly) {
      const pctText = `${pctReturn >= 0 ? '+' : ''}${(pctReturn * 100).toFixed(2)}%`;
      reason = `Single-day price move of ${pctText} exceeded ${(threshold * 100).toFixed(0)}% threshold (${prev.date} -> ${bar.date})`;
      anomalies.push({
        symbol,
        date: bar.date,
        prevClose: prevPx,
        currClose: currPx,
        pctReturn,
        reason,
      });
    }

    return {
      ...bar,
      dailyReturn: Number(pctReturn.toFixed(6)),
      anomalyFlag: isAnomaly,
      anomalyReason: isAnomaly ? reason : null,
    };
  });

  return { bars: annotated, anomalies };
}
