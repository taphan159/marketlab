'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Download,
} from 'lucide-react';
import { TradingViewChart } from '@/components/charts/TradingViewChart';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useLearningMode } from '@/contexts/LearningModeContext';
import { useThemeMode } from '@/contexts/ThemeContext';
import type { TickerDetailData, TimeframeRange } from '@/lib/db/types';
import { cn } from '@/lib/utils';
import { OpenInLabToolbar } from './OpenInLabToolbar';
import { RiskMetricsStrip } from './RiskMetricsStrip';

interface TickerHubClientProps {
  data: TickerDetailData;
}

const TIMEFRAMES: readonly TimeframeRange[] = ['1M', '6M', '1Y', '5Y', 'MAX'];
const TIMEFRAME_BARS: Record<TimeframeRange, number> = {
  '1M': 22,
  '6M': 126,
  '1Y': 252,
  '5Y': 1260,
  MAX: Number.MAX_SAFE_INTEGER,
};

function formatQuotePrice(price: number): string {
  return `$${price.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TickerHubClient({ data }: TickerHubClientProps) {
  const { asset, bars, metrics } = data;
  const { theme } = useThemeMode();
  const { isAnalyst } = useLearningMode();

  const [chartType, setChartType] = React.useState<'candlestick' | 'area'>(
    'candlestick'
  );
  const [timeframe, setTimeframe] = React.useState<TimeframeRange>('1Y');
  const [showSma20, setShowSma20] = React.useState(true);
  const [showSma50, setShowSma50] = React.useState(false);
  const [showVolatility21, setShowVolatility21] = React.useState(false);
  const [startingAmountStr, setStartingAmountStr] = React.useState('1000');

  const pos1D = metrics.change1D >= 0;

  const timeframeSummary = React.useMemo(() => {
    const count = TIMEFRAME_BARS[timeframe];
    const startIdx = Math.max(0, bars.length - count);
    const slice = bars.slice(startIdx);
    const first = slice[0];
    const last = slice[slice.length - 1];
    const pctReturn =
      first && last && first.adjClose > 0
        ? last.adjClose / first.adjClose - 1
        : 0;
    const parsed = Number.parseFloat(startingAmountStr);
    const startDollar =
      Number.isFinite(parsed) && parsed >= 0 ? parsed : 1000;
    const endDollar = startDollar * (1 + pctReturn);
    return {
      startDate: first?.date ?? '',
      endDate: last?.date ?? '',
      pctReturn,
      startDollar,
      endDollar,
    };
  }, [bars, timeframe, startingAmountStr]);

  const handleDownloadCsv = React.useCallback(() => {
    const header = 'date,open,high,low,close,adj_close,volume';
    const lines = bars.map(
      (b) =>
        `${b.date},${b.open.toFixed(4)},${b.high.toFixed(4)},${b.low.toFixed(4)},${b.close.toFixed(4)},${b.adjClose.toFixed(4)},${b.volume}`
    );
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${asset.symbol}_5Y_EOD.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [bars, asset.symbol]);

  const recentRows = React.useMemo(() => bars.slice(-60).reverse(), [bars]);

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <Link
          href="/"
          className="inline-flex min-h-9 items-center gap-1 rounded-md px-1.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Market Overview</span>
        </Link>

        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {isAnalyst ? 'Analyst Mode' : 'Explorer Mode'}
          </Badge>
          <Badge variant="outline" className="font-mono text-[11px]">
            {data.dataSource === 'supabase' ? 'Supabase Live' : 'Offline Seed • 5Y'}
          </Badge>
        </div>
      </div>

      {/* Hero Quote Header */}
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary/10 px-2.5 py-1 font-mono text-sm font-bold text-primary-text">
              {asset.symbol}
            </span>
            <Badge variant="outline" className="uppercase">
              {asset.assetClass}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {asset.exchange} • {asset.sector}
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {asset.name}
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {asset.description}
          </p>
        </div>

        <div className="flex flex-col items-start lg:items-end tabular-nums">
          <div className="font-mono text-3xl font-bold tracking-tight text-foreground">
            {formatQuotePrice(metrics.lastPrice)}
          </div>
          <div
            className={cn(
              'mt-1 inline-flex items-center gap-1 font-mono text-sm font-semibold',
              pos1D ? 'text-gain-text' : 'text-loss-text'
            )}
          >
            {pos1D ? (
              <ArrowUpRight className="size-4" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="size-4" aria-hidden="true" />
            )}
            <span>
              {pos1D ? '+' : ''}
              {metrics.change1D.toFixed(2)} ({pos1D ? '+' : ''}
              {(metrics.return1D * 100).toFixed(2)}%)
            </span>
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              1D
            </span>
          </div>
        </div>
      </div>

      {/* Open in Lab Toolbar */}
      <div className="mb-6">
        <OpenInLabToolbar
          symbol={asset.symbol}
          dcfEligible={asset.dcfEligible}
        />
      </div>

      {/* TradingView Chart Card */}
      <Card className="shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">
                Price &amp; Volume Chart
              </CardTitle>
              <div
                role="group"
                aria-label="Chart style"
                className="inline-flex rounded-md border border-border bg-muted p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setChartType('candlestick')}
                  aria-pressed={chartType === 'candlestick'}
                  className={cn(
                    'min-h-9 rounded px-2.5 text-xs font-medium transition-colors sm:min-h-8',
                    chartType === 'candlestick'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Candles
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('area')}
                  aria-pressed={chartType === 'area'}
                  className={cn(
                    'min-h-9 rounded px-2.5 text-xs font-medium transition-colors sm:min-h-8',
                    chartType === 'area'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Area
                </button>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDownloadCsv}
                data-testid="download-csv-btn"
                className="min-h-9 gap-1.5 px-2.5 text-xs sm:min-h-8"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>Download CSV</span>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Timeframes */}
              <div
                role="group"
                aria-label="Timeframe range"
                className="inline-flex rounded-md border border-border bg-muted p-0.5"
              >
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    aria-pressed={timeframe === tf}
                    className={cn(
                      'min-h-9 rounded px-2.5 font-mono text-xs font-medium transition-colors sm:min-h-8',
                      timeframe === tf
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              {/* Technical Overlays with colored swatches */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowSma20((v) => !v)}
                  aria-pressed={showSma20}
                  className={cn(
                    'min-h-9 gap-1.5 px-2.5 text-xs sm:min-h-8',
                    showSma20 &&
                      'border-amber-600/70 bg-amber-500/10 font-semibold text-foreground dark:border-amber-400/70'
                  )}
                >
                  <span
                    className="size-2 rounded-full bg-amber-600"
                    aria-hidden="true"
                  />
                  <span>SMA 20</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowSma50((v) => !v)}
                  aria-pressed={showSma50}
                  className={cn(
                    'min-h-9 gap-1.5 px-2.5 text-xs sm:min-h-8',
                    showSma50 &&
                      'border-sky-600/70 bg-sky-500/10 font-semibold text-foreground dark:border-sky-400/70'
                  )}
                >
                  <span
                    className="size-2 rounded-full bg-sky-600 dark:bg-sky-400"
                    aria-hidden="true"
                  />
                  <span>SMA 50</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowVolatility21((v) => !v)}
                  aria-pressed={showVolatility21}
                  className={cn(
                    'min-h-9 gap-1.5 px-2.5 text-xs sm:min-h-8',
                    showVolatility21 &&
                      'border-teal-700/70 bg-teal-600/10 font-semibold text-foreground dark:border-teal-400/70'
                  )}
                >
                  <span
                    className="size-2 rounded-full bg-teal-700 dark:bg-teal-400"
                    aria-hidden="true"
                  />
                  <span>21D Vol</span>
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-4">
          <TradingViewChart
            bars={bars}
            symbol={asset.symbol}
            theme={theme}
            chartType={chartType}
            timeframe={timeframe}
            showSma20={showSma20}
            showSma50={showSma50}
            showVolatility21={showVolatility21}
          />

          {/* Compact Institutional Timeframe Growth Simulator */}
          <div
            data-testid="timeframe-growth-bar"
            className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between tabular-nums"
          >
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="growth-start-input"
                className="font-medium text-foreground"
              >
                {timeframe} Hypothetical Growth — Start with $
              </label>
              <Input
                id="growth-start-input"
                type="number"
                min={0}
                step={100}
                value={startingAmountStr}
                onChange={(e) => setStartingAmountStr(e.target.value)}
                className="h-8 w-24 bg-card font-mono text-xs tabular-nums"
              />
              <span className="text-muted-foreground">
                ({timeframeSummary.startDate} → {timeframeSummary.endDate})
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono">
              <span className="text-muted-foreground">Ending Value:</span>
              <span className="text-sm font-bold text-foreground">
                {formatQuotePrice(timeframeSummary.endDollar)}
              </span>
              <span
                className={cn(
                  'font-semibold',
                  timeframeSummary.pctReturn >= 0
                    ? 'text-gain-text'
                    : 'text-loss-text'
                )}
              >
                ({timeframeSummary.pctReturn >= 0 ? '+' : ''}
                {(timeframeSummary.pctReturn * 100).toFixed(2)}%)
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Metrics Strip */}
      <RiskMetricsStrip metrics={metrics} />

      {/* Collapsible Historical OHLCV Data Table */}
      <details className="group mt-6 rounded-lg border border-border bg-card shadow-xs">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-foreground select-none hover:bg-muted/30">
          <span>
            Inspect Historical OHLCV Data (Latest 60 of {bars.length} Trading Days)
          </span>
          <ChevronDown
            className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>
        <div className="border-t border-border">
          <div className="max-h-[340px] w-full overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="font-mono text-xs">Date</TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    Open
                  </TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    High
                  </TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    Low
                  </TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    Close
                  </TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    Adj Close
                  </TableHead>
                  <TableHead className="text-right font-mono text-xs">
                    Volume
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="font-mono text-xs tabular-nums">
                {recentRows.map((bar) => (
                  <TableRow key={bar.date}>
                    <TableCell className="font-semibold whitespace-nowrap">
                      {bar.date}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatQuotePrice(bar.open)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatQuotePrice(bar.high)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatQuotePrice(bar.low)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatQuotePrice(bar.close)}
                    </TableCell>
                    <TableCell className="text-right">
                      {formatQuotePrice(bar.adjClose)}
                    </TableCell>
                    <TableCell className="text-right">
                      {bar.volume.toLocaleString('en-US')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </details>

      <div className="mt-6">
        <ModeCallout
          explorerTitle={`Understanding ${asset.symbol} Chart & Risk`}
          explorerBody={`Candlesticks show the open, high, low, and close price each day (green = finished higher, red = finished lower). Turn on SMA 20 and SMA 50 to spot whether the recent trend is above or below its medium-term average, toggle 21D Vol to see annualized volatility on the left % axis, or click "Open in Lab" above to test ${asset.symbol} inside our interactive Risk, DCF, or Python labs.`}
          explorerFormula="20-Day Moving Average = Average of the last 20 closing prices"
          analystTitle={`${asset.symbol} Quantitative Diagnostics & Technical Overlays`}
          analystBody={`Overlays compute causal trailing Simple Moving Averages (SMA 20/50) and 21-trading-day annualized realized log-return volatility on adjusted closes. Trailing 1Y return is ${(metrics.return1Y * 100).toFixed(2)}% with 5Y CAGR ${(metrics.annualizedReturn * 100).toFixed(2)}% and max drawdown ${(metrics.maxDrawdown * 100).toFixed(2)}%.`}
          analystLatex="\text{SMA}_k(t) = \frac{1}{k}\sum_{j=0}^{k-1} P_{t-j}, \qquad \hat{\sigma}_{21}(t) = \sqrt{252}\,s\!\left(\{r_{t-20},\dots,r_t\}\right)"
        />
      </div>
    </div>
  );
}
