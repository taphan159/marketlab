'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight, Landmark } from 'lucide-react';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { MacroSnapshotSummary, TickerSummary } from '@/lib/db/types';
import { cn } from '@/lib/utils';

interface MacroSnapshotStripProps {
  tickers: TickerSummary[];
  macroSnapshot: MacroSnapshotSummary;
}

const SNAPSHOT_SYMBOLS = ['SPY', 'QQQ', 'TLT', 'GLD', 'BTC-USD'] as const;

function formatTilePrice(symbol: string, price: number): string {
  if (symbol === 'BTC-USD') {
    return `$${price.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  }
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function MacroSnapshotStrip({
  tickers,
  macroSnapshot,
}: MacroSnapshotStripProps) {
  const { isAnalyst } = useLearningMode();
  const bySymbol = new Map(tickers.map((t) => [t.symbol, t]));

  const marketTiles = SNAPSHOT_SYMBOLS.map((sym) => bySymbol.get(sym)).filter(
    (t): t is TickerSummary => Boolean(t)
  );

  const spreadPositive = macroSnapshot.spread10YFedFunds >= 0;

  return (
    <section aria-label="Market indices and macro snapshot" className="mb-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        {marketTiles.map((item) => {
          const pos = item.metrics.return1D >= 0;
          return (
            <Link
              key={item.symbol}
              href={`/ticker/${encodeURIComponent(item.symbol)}`}
              className="group flex flex-col justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/30"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-xs font-bold text-foreground">
                  {item.symbol}
                </span>
                <span className="truncate text-[10px] uppercase text-muted-foreground">
                  {item.assetClass}
                </span>
              </div>

              <div className="mt-2 font-mono text-base font-bold text-foreground tabular-nums">
                {formatTilePrice(item.symbol, item.metrics.lastPrice)}
              </div>

              <div
                className={cn(
                  'mt-1 inline-flex items-center gap-0.5 font-mono text-xs font-semibold tabular-nums',
                  pos ? 'text-gain-text' : 'text-loss-text'
                )}
              >
                {pos ? (
                  <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="size-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {pos ? '+' : ''}
                  {(item.metrics.return1D * 100).toFixed(2)}%
                </span>
              </div>
            </Link>
          );
        })}

        {/* FEDFUNDS */}
        <Link
          href="/labs/macro"
          className="flex flex-col justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/30"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-xs font-bold text-foreground">
              FEDFUNDS
            </span>
            <Landmark className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-base font-bold text-foreground tabular-nums">
            {macroSnapshot.fedFundsLatest.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {isAnalyst ? 'Policy Rate' : 'Fed Rate'}
          </div>
        </Link>

        {/* DGS10 */}
        <Link
          href="/labs/macro"
          className="flex flex-col justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/30"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-xs font-bold text-foreground">
              DGS10
            </span>
            <Landmark className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-base font-bold text-foreground tabular-nums">
            {macroSnapshot.dgs10Latest.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {isAnalyst ? '10Y CMT Yield' : '10Y Treasury'}
          </div>
        </Link>

        {/* 10Y - Fed Funds Spread */}
        <Link
          href="/labs/macro"
          className="flex flex-col justify-between rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-accent/30"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-xs font-bold text-foreground">
              10Y–FF
            </span>
            <span
              className={cn(
                'rounded px-1 py-0.5 text-[10px] font-semibold',
                spreadPositive
                  ? 'bg-emerald-500/10 text-gain-text'
                  : 'bg-red-500/10 text-loss-text'
              )}
            >
              {spreadPositive ? 'Normal' : 'Inverted'}
            </span>
          </div>
          <div
            className={cn(
              'mt-2 font-mono text-base font-bold tabular-nums',
              spreadPositive ? 'text-gain-text' : 'text-loss-text'
            )}
          >
            {spreadPositive ? '+' : ''}
            {macroSnapshot.spread10YFedFunds.toFixed(2)}%
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {isAnalyst
              ? `10Y–2Y: ${macroSnapshot.spread10Y2Y >= 0 ? '+' : ''}${Math.round(macroSnapshot.spread10Y2Y * 100)} bps`
              : 'Rate Spread'}
          </div>
        </Link>
      </div>
    </section>
  );
}
