import type { OhlcvBar } from '@/lib/db/types';
import type { MarketDataProvider } from './provider';

interface FmpHistoricalBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjClose?: number;
  volume?: number;
}

export class FmpMarketDataProvider implements MarketDataProvider {
  readonly name = 'fmp';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey.trim()) {
      throw new Error('FMP_API_KEY is required for FmpMarketDataProvider.');
    }
    this.apiKey = apiKey.trim();
  }

  async fetchDailyBars(
    symbol: string,
    startDate?: string,
    endDate?: string
  ): Promise<OhlcvBar[]> {
    const fmpSymbol = symbol.trim().toUpperCase().replace('-', '');
    const params = new URLSearchParams({ apikey: this.apiKey });
    if (startDate) params.set('from', startDate);
    if (endDate) params.set('to', endDate);

    const url = `https://financialmodelingprep.com/api/v3/historical-price-full/${encodeURIComponent(fmpSymbol)}?${params.toString()}`;
    const response = await fetch(url, { cache: 'no-store' });

    if (!response.ok) {
      throw new Error(
        `FMP request failed for ${symbol}: HTTP ${response.status} ${response.statusText}`
      );
    }

    const payload = (await response.json()) as {
      historical?: FmpHistoricalBar[];
    };
    const rows = Array.isArray(payload?.historical) ? payload.historical : [];

    const bars: OhlcvBar[] = [];
    for (const row of rows) {
      const date = row.date?.slice(0, 10);
      const adjClose = row.adjClose ?? row.close;
      if (
        !date ||
        !Number.isFinite(row.open) ||
        !Number.isFinite(row.high) ||
        !Number.isFinite(row.low) ||
        !Number.isFinite(row.close) ||
        !Number.isFinite(adjClose) ||
        adjClose <= 0
      ) {
        continue;
      }
      const adjRatio = row.close > 0 ? adjClose / row.close : 1;
      const adjOpen = row.open * adjRatio;
      const adjHigh = row.high * adjRatio;
      const adjLow = row.low * adjRatio;

      bars.push({
        date,
        open: adjOpen,
        high: Math.max(adjHigh, adjOpen, adjClose),
        low: Math.min(adjLow, adjOpen, adjClose),
        close: adjClose,
        adjClose,
        volume: Math.max(0, Math.round(row.volume ?? 0)),
      });
    }

    return bars.sort((a, b) => a.date.localeCompare(b.date));
  }
}
