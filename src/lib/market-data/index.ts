import { FmpMarketDataProvider } from './fmp';
import { FredMacroDataProvider } from './fred';
import type { MacroDataProvider, MarketDataProvider } from './provider';
import { SeedMacroDataProvider, SeedMarketDataProvider } from './seed-provider';
import { TiingoMarketDataProvider } from './tiingo';

export * from './provider';
export * from './tiingo';
export * from './fmp';
export * from './fred';
export * from './seed-provider';

export function createMarketDataProvider(): MarketDataProvider {
  const tiingoKey = process.env.TIINGO_API_KEY?.trim();
  if (tiingoKey) {
    return new TiingoMarketDataProvider(tiingoKey);
  }
  const fmpKey = process.env.FMP_API_KEY?.trim();
  if (fmpKey) {
    return new FmpMarketDataProvider(fmpKey);
  }
  return new SeedMarketDataProvider();
}

export function createMacroDataProvider(): MacroDataProvider {
  const fredKey = process.env.FRED_API_KEY?.trim();
  if (fredKey) {
    return new FredMacroDataProvider(fredKey);
  }
  return new SeedMacroDataProvider();
}
