'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Search,
} from 'lucide-react';
import { Sparkline } from '@/components/charts/Sparkline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { AssetClass, TickerSummary } from '@/lib/db/types';
import { cn } from '@/lib/utils';

interface UniverseTableProps {
  tickers: TickerSummary[];
}

type FilterClass = 'all' | Exclude<AssetClass, 'macro'>;
type SortKey =
  | 'symbol'
  | 'lastPrice'
  | 'return1D'
  | 'return1Y'
  | 'annualizedVolatility'
  | 'sharpeRatio'
  | 'betaVsSpy'
  | 'maxDrawdown';

const FILTER_OPTIONS: Array<{ id: FilterClass; label: string }> = [
  { id: 'all', label: 'All (13)' },
  { id: 'equity', label: 'Equities' },
  { id: 'etf', label: 'ETFs' },
  { id: 'bond', label: 'Bonds' },
  { id: 'commodity', label: 'Commodities' },
  { id: 'crypto', label: 'Crypto' },
];

function formatPrice(symbol: string, price: number): string {
  if (symbol === 'BTC-USD') {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function UniverseTable({ tickers }: UniverseTableProps) {
  const { isAnalyst } = useLearningMode();
  const [filterClass, setFilterClass] = React.useState<FilterClass>('all');
  const [query, setQuery] = React.useState('');
  const [sortKey, setSortKey] = React.useState<SortKey>('symbol');
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');

  const handleSort = (nextKey: SortKey) => {
    if (sortKey === nextKey) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(nextKey);
      setSortDir(nextKey === 'symbol' ? 'asc' : 'desc');
    }
  };

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tickers.filter((t) => {
      if (filterClass !== 'all' && t.assetClass !== filterClass) {
        return false;
      }
      if (!q) return true;
      return (
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.sector.toLowerCase().includes(q)
      );
    });

    if (sortKey === 'symbol' && sortDir === 'asc') {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'symbol') {
        cmp = a.symbol.localeCompare(b.symbol);
      } else {
        const av = a.metrics[sortKey] ?? -999;
        const bv = b.metrics[sortKey] ?? -999;
        cmp = av - bv;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [tickers, filterClass, query, sortKey, sortDir]);

  const getAriaSort = (
    key: SortKey
  ): 'ascending' | 'descending' | 'none' => {
    if (sortKey !== key) return 'none';
    return sortDir === 'asc' ? 'ascending' : 'descending';
  };

  const sortHeaderButton = (label: string, key: SortKey, tip: string) => {
    const active = sortKey === key;
    const SortIcon = active
      ? sortDir === 'asc'
        ? ArrowUp
        : ArrowDown
      : ArrowUpDown;
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => handleSort(key)}
            data-testid={`sort-btn-${key}`}
            className="inline-flex min-h-10 items-center gap-1 font-semibold text-foreground hover:text-primary-text sm:min-h-8"
          >
            <span>{label}</span>
            <SortIcon
              className={cn(
                'size-3.5 shrink-0',
                active ? 'text-primary-text' : 'text-muted-foreground/60'
              )}
              aria-hidden="true"
            />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{tip}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <section
      aria-label="Curated asset universe"
      className="rounded-xl border border-border bg-card shadow-xs"
    >
      <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilterClass(opt.id)}
              aria-pressed={filterClass === opt.id}
              className={cn(
                'min-h-11 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:min-h-8',
                filterClass === opt.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by symbol or sector..."
            aria-label="Filter universe table"
            className="h-10 pl-9 text-sm sm:h-9"
          />
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-border/60 bg-muted/20 px-4 py-1.5 text-[11px] text-muted-foreground md:hidden">
        <span>Pinned Symbol column</span>
        <span>Swipe table →</span>
      </div>

      <div className="w-full overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead
                aria-sort={getAriaSort('symbol')}
                className="sticky left-0 z-20 min-w-[148px] border-r border-border/60 bg-muted/95 backdrop-blur-xs sm:min-w-[180px]"
              >
                {sortHeaderButton(
                  'Symbol',
                  'symbol',
                  'Click any ticker to open its interactive chart and Risk Hub'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('lastPrice')}
                className="text-right"
              >
                {sortHeaderButton(
                  'Price',
                  'lastPrice',
                  'Latest adjusted end-of-day closing price'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('return1D')}
                className="text-right"
              >
                {sortHeaderButton(
                  '1D %',
                  'return1D',
                  'Single-day simple percentage return'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('return1Y')}
                className="text-right"
              >
                {sortHeaderButton(
                  '1Y %',
                  'return1Y',
                  'Trailing 252-trading-day cumulative return'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('annualizedVolatility')}
                className="text-right"
              >
                {sortHeaderButton(
                  isAnalyst ? 'Ann. Vol (σ)' : 'Risk (Vol)',
                  'annualizedVolatility',
                  isAnalyst
                    ? 'Annualized sample standard deviation of daily log returns (√252 × s)'
                    : 'How widely the price swings over a year'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('sharpeRatio')}
                className="text-right"
              >
                {sortHeaderButton(
                  'Sharpe',
                  'sharpeRatio',
                  isAnalyst
                    ? 'Excess annualized return per unit of volatility relative to Fed Funds'
                    : 'Return earned per unit of risk taken (higher is better)'
                )}
              </TableHead>
              <TableHead
                aria-sort={getAriaSort('betaVsSpy')}
                className="text-right"
              >
                {sortHeaderButton(
                  'Beta',
                  'betaVsSpy',
                  isAnalyst
                    ? 'OLS slope of daily asset log returns regressed on SPY log returns'
                    : 'Sensitivity vs S&P 500 (1.0 moves with the market)'
                )}
              </TableHead>
              {isAnalyst ? (
                <TableHead
                  aria-sort={getAriaSort('maxDrawdown')}
                  className="text-right"
                >
                  {sortHeaderButton(
                    'Max DD',
                    'maxDrawdown',
                    'Worst 5-year peak-to-trough decline'
                  )}
                </TableHead>
              ) : null}
              <TableHead className="text-right">90D Trend</TableHead>
              <TableHead className="text-right">Quick Labs</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {rows.map((item) => {
              const m = item.metrics;
              const pos1D = m.return1D >= 0;
              const pos1Y = m.return1Y >= 0;
              return (
                <TableRow key={item.symbol} className="group hover:bg-muted/30">
                  <TableCell className="sticky left-0 z-10 border-r border-border/60 bg-card group-hover:bg-muted/30">
                    <Link
                      href={`/ticker/${encodeURIComponent(item.symbol)}`}
                      className="group/link flex flex-col"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-primary-text group-hover/link:underline">
                          {item.symbol}
                        </span>
                        <Badge
                          variant="outline"
                          className="h-5 px-1.5 text-[10px] uppercase"
                        >
                          {item.assetClass}
                        </Badge>
                      </div>
                      <span className="max-w-[130px] truncate text-xs text-muted-foreground sm:max-w-[200px]">
                        {item.name}
                      </span>
                    </Link>
                  </TableCell>

                  <TableCell className="text-right font-mono font-semibold">
                    {formatPrice(item.symbol, m.lastPrice)}
                  </TableCell>

                  <TableCell
                    className={cn(
                      'text-right font-mono font-medium',
                      pos1D ? 'text-gain-text' : 'text-loss-text'
                    )}
                  >
                    <span className="inline-flex items-center justify-end gap-0.5">
                      {pos1D ? (
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="size-3.5" aria-hidden="true" />
                      )}
                      {pos1D ? '+' : ''}
                      {(m.return1D * 100).toFixed(2)}%
                    </span>
                  </TableCell>

                  <TableCell
                    className={cn(
                      'text-right font-mono font-medium',
                      pos1Y ? 'text-gain-text' : 'text-loss-text'
                    )}
                  >
                    {pos1Y ? '+' : ''}
                    {(m.return1Y * 100).toFixed(1)}%
                  </TableCell>

                  <TableCell className="text-right font-mono">
                    {(m.annualizedVolatility * 100).toFixed(1)}%
                  </TableCell>

                  <TableCell className="text-right font-mono">
                    {m.sharpeRatio.toFixed(2)}
                  </TableCell>

                  <TableCell className="text-right font-mono">
                    {m.betaVsSpy !== null ? m.betaVsSpy.toFixed(2) : '—'}
                  </TableCell>

                  {isAnalyst ? (
                    <TableCell className="text-right font-mono text-loss-text">
                      {(m.maxDrawdown * 100).toFixed(1)}%
                    </TableCell>
                  ) : null}

                  <TableCell className="text-right">
                    <Sparkline
                      data={item.sparkline}
                      positive={
                        item.sparkline.length >= 2
                          ? item.sparkline[item.sparkline.length - 1].close >=
                            item.sparkline[0].close
                          : true
                      }
                    />
                  </TableCell>

                  <TableCell className="text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 sm:gap-1">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-10 px-3 text-xs sm:h-7 sm:min-h-7 sm:px-2"
                      >
                        <Link
                          href={`/labs/risk?symbol=${encodeURIComponent(item.symbol)}`}
                        >
                          Risk
                        </Link>
                      </Button>
                      {item.dcfEligible ? (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="min-h-10 px-3 text-xs sm:h-7 sm:min-h-7 sm:px-2"
                        >
                          <Link
                            href={`/labs/dcf?symbol=${encodeURIComponent(item.symbol)}`}
                          >
                            DCF
                          </Link>
                        </Button>
                      ) : null}
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="min-h-10 px-3 text-xs sm:h-7 sm:min-h-7 sm:px-2"
                      >
                        <Link
                          href={`/labs/python?symbol=${encodeURIComponent(item.symbol)}`}
                        >
                          Py
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={isAnalyst ? 10 : 9}
                  className="py-8 text-center text-sm text-muted-foreground"
                >
                  No tickers match your current filter.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
