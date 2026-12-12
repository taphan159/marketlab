'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowDownRight, ArrowLeft, ArrowUpRight } from 'lucide-react';
import { TradingViewChart } from '@/components/charts/TradingViewChart';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

function formatQuotePrice(symbol: string, price: number): string {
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

  const pos1D = metrics.change1D >= 0;

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <Link
          href="/"
          className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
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
            {formatQuotePrice(asset.symbol, metrics.lastPrice)}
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
                    'min-h-8 rounded px-2.5 text-xs font-medium transition-colors',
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
                    'min-h-8 rounded px-2.5 text-xs font-medium transition-colors',
                    chartType === 'area'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Area
                </button>
              </div>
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
                      'min-h-8 rounded px-2.5 font-mono text-xs font-medium transition-colors',
                      timeframe === tf
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {tf}
                  </button>
                ))}
              </div>

              {/* Technical Overlays */}
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={showSma20 ? 'secondary' : 'outline'}
                  onClick={() => setShowSma20((v) => !v)}
                  aria-pressed={showSma20}
                  className="h-8 px-2.5 text-xs"
                >
                  SMA 20
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={showSma50 ? 'secondary' : 'outline'}
                  onClick={() => setShowSma50((v) => !v)}
                  aria-pressed={showSma50}
                  className="h-8 px-2.5 text-xs"
                >
                  SMA 50
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={showVolatility21 ? 'secondary' : 'outline'}
                  onClick={() => setShowVolatility21((v) => !v)}
                  aria-pressed={showVolatility21}
                  className="h-8 px-2.5 text-xs"
                >
                  21D Vol
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-4">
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
        </CardContent>
      </Card>

      {/* Risk Metrics Strip */}
      <RiskMetricsStrip metrics={metrics} />

      <div className="mt-6">
        <ModeCallout
          explorerTitle={`Understanding ${asset.symbol} Chart & Risk`}
          explorerBody={`Candlesticks show the open, high, low, and close price each day (green = finished higher, red = finished lower). Turn on SMA 20 and SMA 50 to spot whether the recent trend is above or below its medium-term average, or click "Open in Lab" above to test ${asset.symbol} inside our interactive Risk, DCF, or Python labs.`}
          explorerFormula="20-Day Moving Average = Average of the last 20 closing prices"
          analystTitle={`${asset.symbol} Quantitative Diagnostics & Technical Overlays`}
          analystBody={`Overlays compute causal trailing Simple Moving Averages (SMA 20/50) and 21-trading-day annualized realized log-return volatility on adjusted closes. Trailing 1Y return is ${(metrics.return1Y * 100).toFixed(2)}% with 5Y CAGR ${(metrics.annualizedReturn * 100).toFixed(2)}% and max drawdown ${(metrics.maxDrawdown * 100).toFixed(2)}%.`}
          analystLatex="\text{SMA}_k(t) = \frac{1}{k}\sum_{j=0}^{k-1} P_{t-j}, \qquad \hat{\sigma}_{21}(t) = \sqrt{252}\,s\!\left(\{r_{t-20},\dots,r_t\}\right)"
        />
      </div>
    </div>
  );
}
