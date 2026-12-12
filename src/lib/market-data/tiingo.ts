import type { OhlcvBar } from '@/lib/db/types';
import type { MarketDataProvider } from './provider';

interface TiingoBarResponse {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjOpen?: number;
  adjHigh?: number;
  adjLow?: number;
  adjClose?: number;
  volume?: number;
  adjVolume?: number;
}

export class TiingoMarketDataProvider implements MarketDataProvider {
  readonly name = 'tiingo';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey.trim()) {
      throw new Error('TIINGO_API_KEY is required for TiingoMarketDataProvider.');
    }
    this.apiKey = apiKey.trim();
  }

  async fetchDailyBars(
    symbol: string,
    startDate?: string,
    endDate?: string
  ): Promise<OhlcvBar[]> {
    const normalized = symbol.trim().toLowerCase();
    const isCrypto = normalized.endsWith('-usd');
    const url = isCrypto
      ? this.buildCryptoUrl(normalized, startDate, endDate)
      : this.buildEquityUrl(normalized, startDate, endDate);

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Token ${this.apiKey}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(
        `Tiingo request failed for ${symbol}: HTTP ${response.status} ${response.statusText}`
      );
    }

    const payload = (await response.json()) as unknown;
    if (isCrypto) {
      const records = Array.isArray(payload) ? payload : [];
      const first = records[0] as { priceData?: TiingoBarResponse[] } | undefined;
      const rows = first?.priceData ?? [];
      return this.normalizeBars(rows);
    }

    const rows = Array.isArray(payload) ? (payload as TiingoBarResponse[]) : [];
    return this.normalizeBars(rows);
  }

  private buildEquityUrl(
    ticker: string,
    startDate?: string,
    endDate?: string
  ): string {
    const params = new URLSearchParams();
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    const qs = params.toString();
    return `https://api.tiingo.com/tiingo/daily/${encodeURIComponent(ticker)}/prices${qs ? `?${qs}` : ''}`;
  }

  private buildCryptoUrl(
    ticker: string,
    startDate?: string,
    endDate?: string
  ): string {
    const cleanTicker = ticker.replace('-', '');
    const params = new URLSearchParams({
      tickers: cleanTicker,
      resampleFreq: '1day',
    });
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    return `https://api.tiingo.com/tiingo/crypto/prices?${params.toString()}`;
  }

  private normalizeBars(rows: TiingoBarResponse[]): OhlcvBar[] {
    const bars: OhlcvBar[] = [];
    for (const row of rows) {
      const date = row.date.slice(0, 10);
      const open = row.adjOpen ?? row.open;
      const high = row.adjHigh ?? row.high;
      const low = row.adjLow ?? row.low;
      const close = row.adjClose ?? row.close;
      const adjClose = row.adjClose ?? row.close;
      const volume = Math.max(0, Math.round(row.adjVolume ?? row.volume ?? 0));
      if (
        !date ||
        !Number.isFinite(open) ||
        !Number.isFinite(high) ||
        !Number.isFinite(low) ||
        !Number.isFinite(close) ||
        adjClose <= 0
      ) {
        continue;
      }
      bars.push({
        date,
        open,
        high: Math.max(high, open, close),
        low: Math.min(low, open, close),
        close,
        adjClose,
        volume,
      });
    }
    return bars.sort((a, b) => a.date.localeCompare(b.date));
  }
}
