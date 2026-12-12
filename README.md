# MarketLab

Production-grade Yahoo Finance / Koyfin-inspired financial education platform for high school (**Explorer Mode**) and university (**Analyst Mode**) students, engineered for solo maintainability in a single Next.js repository.

## Architecture & Stack
- **Framework**: Next.js 16 (App Router, React 19, TypeScript `strict: true`), Tailwind CSS v4, Radix / shadcn UI
- **Charting & Math**: TradingView Lightweight Charts v5 (OHLCV candles, area, volume, SMA 20/50, 21D rolling volatility), Recharts v3 (histograms, CAPM OLS scatter, yield curves, macro spreads, bond duration curves, sparklines), KaTeX
- **Data Layer & Offline Fallback**: PostgreSQL / Supabase schema (`supabase/migrations/001_initial_schema.sql`), typed repository (`src/lib/db/`), market data providers (`src/lib/market-data/` for Tiingo, FMP, FRED), and a deterministic 5-year offline dataset (`data/seed/`) covering 15 core tickers & macro series
- **Automated Daily EOD Sync**: `scripts/sync-eod.ts` + `.github/workflows/daily-eod-sync.yml` (Mon–Fri 6:00 PM EST / `23:00 UTC`) with automatic flagging of `>40%` single-day moves
- **In-Browser Python Compute**: Lazy-loaded WebAssembly Pyodide Module Worker (`public/workers/pyodide-worker.js`) pre-loaded with `numpy`, `pandas`, `df` (5-year OHLCV), and `prices_df`

## Pages & Interactive Labs
- `/` — **Market Overview**: `Cmd+K` search palette, 8-tile indices/macro snapshot strip, sortable universe table with inline sparklines, and lab launch cards
- `/ticker/[symbol]` — **Ticker Hub**: Interactive TradingView chart (`1M`, `6M`, `1Y`, `5Y`, `MAX`, SMA/volatility overlays), 5-year risk metrics strip, and **Open in Lab** toolbar
- `/labs/risk` — **Stats & Math Lab**: Log-return histogram vs. Normal PDF, skewness/excess kurtosis, interactive VaR confidence slider (`90%`–`99.5%`), and CAPM OLS regression vs. `SPY`
- `/labs/dcf` — **Finance Valuation Lab**: Interactive DCF sliders (revenue growth, EBIT margin, WACC, terminal growth + Analyst reinvestment controls), FCFF projection table, EV-to-equity bridge, and 2D WACC-vs-`g` heatmap
- `/labs/macro` — **Economics & Macro Lab**: Multi-regime US Treasury yield curve visualizer (`1M`–`30Y`), Fed Funds vs. `10Y` spread history, and interactive bond duration & convexity shock simulator
- `/labs/python` — **Data Science Sandbox**: In-browser Pyodide notebook with 3 starter scripts (Rolling Volatility, Correlation Matrix, Moving Average Backtest)

## Local Development & Verification

```bash
npm install
npm run dev
```

No external API keys are required for local runs (`data/seed/` loads automatically). See `.env.example` to connect Supabase, Tiingo, FMP, and FRED.

### Verification Commands
```bash
npm test                               # Vitest analytical benchmarks (<1e-4 tol) + repository & anomaly checks
npx tsc --noEmit                       # TypeScript strict typecheck
npm run lint                           # ESLint verification
npm run build                          # Production Next.js build
npx tsx scripts/sync-eod.ts --dry-run  # Offline ETL dry-run validation
```