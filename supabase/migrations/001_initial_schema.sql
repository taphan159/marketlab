-- MarketLab Initial PostgreSQL / Supabase Schema
-- Covers normalized asset metadata, adjusted daily EOD prices,
-- macroeconomic time series (FRED), and daily ETL sync audit logs.

create extension if not exists pgcrypto;

-- 1. Core Asset & Series Metadata
create table if not exists public.assets (
  symbol text primary key,
  name text not null,
  asset_class text not null check (asset_class in ('equity', 'etf', 'bond', 'commodity', 'crypto', 'macro')),
  sector text not null,
  exchange text not null,
  currency text not null default 'USD',
  description text not null default '',
  is_benchmark boolean not null default false,
  dcf_eligible boolean not null default false,
  dcf_fundamentals jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Daily Adjusted End-of-Day OHLCV Prices
create table if not exists public.eod_prices (
  symbol text not null references public.assets(symbol) on delete cascade,
  trade_date date not null,
  open double precision not null check (open > 0),
  high double precision not null check (high > 0),
  low double precision not null check (low > 0),
  close double precision not null check (close > 0),
  adj_close double precision not null check (adj_close > 0),
  volume bigint not null check (volume >= 0),
  daily_return double precision,
  anomaly_flag boolean not null default false,
  anomaly_reason text,
  source text not null default 'seed',
  updated_at timestamptz not null default now(),
  primary key (symbol, trade_date),
  constraint eod_prices_ohlc_bounds check (low <= least(open, close) and high >= greatest(open, close))
);

create index if not exists idx_eod_prices_symbol_date_desc
  on public.eod_prices (symbol, trade_date desc);

create index if not exists idx_eod_prices_anomaly_flag
  on public.eod_prices (anomaly_flag)
  where anomaly_flag = true;

-- 3. Macroeconomic Time Series (e.g., FEDFUNDS, DGS10, DGS2)
create table if not exists public.macro_series (
  series_id text not null references public.assets(symbol) on delete cascade,
  obs_date date not null,
  value double precision not null,
  unit text not null default 'percent',
  anomaly_flag boolean not null default false,
  anomaly_reason text,
  source text not null default 'seed',
  updated_at timestamptz not null default now(),
  primary key (series_id, obs_date)
);

create index if not exists idx_macro_series_id_date_desc
  on public.macro_series (series_id, obs_date desc);

-- 4. Automated Daily Sync Audit Log
create table if not exists public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('running', 'success', 'partial', 'failed')),
  provider text not null,
  dry_run boolean not null default false,
  rows_upserted integer not null default 0,
  anomalies_detected integer not null default 0,
  notes text,
  details jsonb
);

-- Enable Row-Level Security (RLS) across all tables
alter table public.assets enable row level security;
alter table public.eod_prices enable row level security;
alter table public.macro_series enable row level security;
alter table public.sync_runs enable row level security;

-- Public read-only access for anonymous and authenticated educational clients;
-- writes are restricted to Supabase service_role (bypasses RLS in ETL jobs).
drop policy if exists "Public read access on assets" on public.assets;
create policy "Public read access on assets"
  on public.assets for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read access on eod_prices" on public.eod_prices;
create policy "Public read access on eod_prices"
  on public.eod_prices for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read access on macro_series" on public.macro_series;
create policy "Public read access on macro_series"
  on public.macro_series for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read access on sync_runs" on public.sync_runs;
create policy "Public read access on sync_runs"
  on public.sync_runs for select
  to anon, authenticated
  using (true);
