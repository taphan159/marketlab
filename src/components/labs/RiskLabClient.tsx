'use client';

import * as React from 'react';
import { CapmScatter } from '@/components/charts/CapmScatter';
import { ReturnHistogram } from '@/components/charts/ReturnHistogram';
import { LabHeader } from '@/components/layout/LabHeader';
import { MathFormula } from '@/components/layout/MathFormula';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { AssetMetadata, TickerDetailData } from '@/lib/db/types';
import {
  buildReturnHistogram,
  computeExcessKurtosis,
  computeLogReturns,
  computeMean,
  computeOlsCapm,
  computeSkewness,
  computeStdDev,
  computeVarMetrics,
} from '@/lib/quant';
import { cn } from '@/lib/utils';

interface RiskLabClientProps {
  initialDetail: TickerDetailData;
  assets: AssetMetadata[];
}

export function RiskLabClient({ initialDetail, assets }: RiskLabClientProps) {
  const { isAnalyst } = useLearningMode();
  const [detail, setDetail] = React.useState<TickerDetailData>(initialDetail);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confidencePct, setConfidencePct] = React.useState<number>(95);
  const [binCount, setBinCount] = React.useState<number>(32);

  const tradeableAssets = React.useMemo(
    () => assets.filter((a) => a.assetClass !== 'macro'),
    [assets]
  );

  const handleSymbolChange = React.useCallback(async (nextSymbol: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/market/${encodeURIComponent(nextSymbol)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        throw new Error(`Could not load data for ${nextSymbol}`);
      }
      const nextDetail = (await res.json()) as TickerDetailData;
      setDetail(nextDetail);
      const url = new URL(window.location.href);
      url.searchParams.set('symbol', nextDetail.asset.symbol);
      window.history.replaceState({}, '', url.toString());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to switch ticker data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const analytics = React.useMemo(() => {
    const prices = detail.bars.map((b) => b.adjClose);
    const logReturns = computeLogReturns(prices);
    const meanDaily = computeMean(logReturns);
    const stdDaily = computeStdDev(logReturns, true);
    const skewness = computeSkewness(logReturns);
    const excessKurtosis = computeExcessKurtosis(logReturns);
    const histogram = buildReturnHistogram(logReturns, binCount);
    const varMetrics = computeVarMetrics(logReturns, confidencePct / 100);

    // Align asset bars & SPY benchmark bars by date for CAPM OLS
    const benchMap = new Map(
      detail.benchmarkBars.map((b) => [b.date, b.adjClose])
    );
    const pairedAssetPrices: number[] = [];
    const pairedBenchPrices: number[] = [];
    const pairedDates: string[] = [];

    for (const bar of detail.bars) {
      const bp = benchMap.get(bar.date);
      if (bp !== undefined && bp > 0 && bar.adjClose > 0) {
        pairedAssetPrices.push(bar.adjClose);
        pairedBenchPrices.push(bp);
        pairedDates.push(bar.date);
      }
    }

    const alignedAssetRet = computeLogReturns(pairedAssetPrices);
    const alignedBenchRet = computeLogReturns(pairedBenchPrices);
    const capm = computeOlsCapm(
      alignedAssetRet,
      alignedBenchRet,
      252,
      pairedDates.slice(1)
    );

    return {
      logReturns,
      meanDaily,
      stdDaily,
      skewness,
      excessKurtosis,
      histogram,
      varMetrics,
      capm,
    };
  }, [detail, confidencePct, binCount]);

  const portfolioSize = 10_000;
  const histDollarLoss = analytics.varMetrics.historicalVar * portfolioSize;
  const paramDollarLoss = analytics.varMetrics.parametricVar * portfolioSize;

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <LabHeader
        title="Stats & Math Lab"
        explorerSubtitle={`Inspect how daily returns behave for ${detail.asset.symbol}, see worst-case 1-day risk with Value at Risk (VaR), and compare moves against the S&P 500.`}
        analystSubtitle={`Empirical log-return density vs. Gaussian MLE benchmark, Fisher-Pearson higher moments, historical/parametric VaR & CVaR, and CAPM OLS diagnostics for ${detail.asset.symbol}.`}
        dataSource={detail.dataSource}
        activeSymbol={detail.asset.symbol}
        assets={tradeableAssets}
        onSymbolChange={handleSymbolChange}
        rightSlot={
          loading ? (
            <Badge variant="secondary">Loading {detail.asset.symbol}...</Badge>
          ) : null
        }
      />

      {error ? (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {/* Top Interactive VaR Control + Moment Strip */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card className="min-w-0 overflow-hidden shadow-xs lg:col-span-1">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">
                VaR Confidence Level
              </CardTitle>
              <span
                data-testid="var-confidence-readout"
                className="rounded-md bg-primary/10 px-2.5 py-1 font-mono text-sm font-bold text-primary-text tabular-nums"
              >
                {confidencePct.toFixed(1)}%
              </span>
            </div>
          </CardHeader>
          <CardContent className="min-w-0 space-y-4">
            <Slider
              aria-label="VaR Confidence Level"
              min={90}
              max={99.5}
              step={0.5}
              value={[confidencePct]}
              onValueChange={(vals) => {
                if (typeof vals[0] === 'number') {
                  setConfidencePct(vals[0]);
                }
              }}
            />
            <div className="flex justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
              <span>90.0%</span>
              <span>95.0%</span>
              <span>99.5%</span>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 tabular-nums">
              <div>
                <div className="text-xs text-muted-foreground">
                  Historical 1D VaR
                </div>
                <div
                  data-testid="hist-var-value"
                  className="font-mono text-lg font-bold text-loss-text"
                >
                  -{(analytics.varMetrics.historicalVar * 100).toFixed(2)}%
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  -${histDollarLoss.toFixed(0)} / $10k
                </div>
              </div>

              <div>
                <div className="text-xs text-muted-foreground">
                  Parametric 1D VaR
                </div>
                <div
                  data-testid="param-var-value"
                  className="font-mono text-lg font-bold text-foreground"
                >
                  -{(analytics.varMetrics.parametricVar * 100).toFixed(2)}%
                </div>
                <div className="font-mono text-xs text-muted-foreground">
                  -${paramDollarLoss.toFixed(0)} / $10k
                </div>
              </div>
            </div>

            {isAnalyst ? (
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 tabular-nums">
                <div>
                  <div className="text-xs text-muted-foreground">
                    Historical CVaR (ES)
                  </div>
                  <div className="font-mono text-sm font-semibold text-loss-text">
                    -{(analytics.varMetrics.historicalCvar * 100).toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    Parametric CVaR
                  </div>
                  <div className="font-mono text-sm font-semibold text-foreground">
                    -{(analytics.varMetrics.parametricCvar * 100).toFixed(2)}%
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Distribution Moments Card */}
        <Card className="min-w-0 overflow-hidden shadow-xs lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {detail.asset.symbol} Daily Log-Return Moments (N ={' '}
              <span className="font-mono tabular-nums">
                {analytics.logReturns.length}
              </span>{' '}
              days)
            </CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 tabular-nums">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">
                  {isAnalyst ? 'Mean Daily (μ)' : 'Avg Daily Return'}
                </div>
                <div
                  className={cn(
                    'mt-1 font-mono text-lg font-bold',
                    analytics.meanDaily >= 0
                      ? 'text-gain-text'
                      : 'text-loss-text'
                  )}
                >
                  {analytics.meanDaily >= 0 ? '+' : ''}
                  {(analytics.meanDaily * 100).toFixed(3)}%
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">
                  {isAnalyst ? 'Daily Std Dev (s)' : 'Daily Swing'}
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-foreground">
                  {(analytics.stdDaily * 100).toFixed(2)}%
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">Skewness</div>
                <div className="mt-1 font-mono text-lg font-bold text-foreground">
                  {analytics.skewness.toFixed(3)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {analytics.skewness < -0.15
                    ? 'Left-tail skewed'
                    : analytics.skewness > 0.15
                      ? 'Right-tail skewed'
                      : 'Near symmetric'}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="text-xs text-muted-foreground">
                  Excess Kurtosis
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-foreground">
                  {analytics.excessKurtosis.toFixed(2)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {analytics.excessKurtosis > 0.5
                    ? 'Fat tails (leptokurtic)'
                    : 'Near-Normal tails'}
                </div>
              </div>
            </div>

            {isAnalyst ? (
              <div className="mt-4 max-w-full overflow-x-auto rounded-md border border-border bg-muted/40 px-3 py-2">
                <MathFormula
                  formula={`r_t = \\ln\\!\\left(\\frac{P_t}{P_{t-1}}\\right), \\quad \\text{VaR}_{\\alpha}^{\\text{norm}} = -(\\hat{\\mu} + \\hat{\\sigma}\\,\\Phi^{-1}(1-\\alpha)), \\quad \\text{ES}_{\\alpha}^{\\text{norm}} = \\frac{\\hat{\\sigma}\\,\\phi(\\Phi^{-1}(1-\\alpha))}{1-\\alpha} - \\hat{\\mu}`}
                  block
                />
              </div>
            ) : (
              <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                Real financial markets rarely follow a perfect bell curve. Positive{' '}
                <strong>Excess Kurtosis</strong> means extreme crash or rally days
                occur more often than a Normal bell curve predicts — which is why
                Historical VaR can differ from Parametric (bell-curve) VaR.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Charts: Histogram + CAPM Scatter */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-xs min-w-0 overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Daily Log-Return Histogram vs. Fitted Normal Curve
              </CardTitle>
              <div
                role="group"
                aria-label="Histogram bin count"
                className="inline-flex items-center gap-1 rounded-md border border-border bg-muted p-0.5 text-xs"
              >
                <span className="px-1.5 text-[11px] text-muted-foreground">
                  Bins:
                </span>
                {[16, 32, 48].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setBinCount(count)}
                    aria-pressed={binCount === count}
                    data-testid={`bin-btn-${count}`}
                    className={cn(
                      'min-h-8 rounded px-2 font-mono text-xs font-medium transition-colors sm:min-h-7',
                      binCount === count
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <ReturnHistogram
              bins={analytics.histogram}
              historicalVar={analytics.varMetrics.historicalVar}
              parametricVar={analytics.varMetrics.parametricVar}
            />
          </CardContent>
        </Card>

        <Card className="shadow-xs min-w-0">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                CAPM OLS Regression: {detail.asset.symbol} vs. SPY
              </CardTitle>
              <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                <span>
                  β = <strong>{analytics.capm.beta.toFixed(2)}</strong>
                </span>
                <span>
                  R² ={' '}
                  <strong>{(analytics.capm.rSquared * 100).toFixed(1)}%</strong>
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            <CapmScatter
              points={analytics.capm.points}
              regressionLine={analytics.capm.regressionLine}
              symbol={detail.asset.symbol}
            />

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-4 tabular-nums">
              <div>
                <div className="text-xs text-muted-foreground">Beta (β)</div>
                <div className="font-mono text-base font-bold text-foreground">
                  {analytics.capm.beta.toFixed(3)}
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Ann. Alpha (α)
                </div>
                <div
                  className={cn(
                    'font-mono text-base font-bold',
                    analytics.capm.alphaAnnualized >= 0
                      ? 'text-gain-text'
                      : 'text-loss-text'
                  )}
                >
                  {analytics.capm.alphaAnnualized >= 0 ? '+' : ''}
                  {(analytics.capm.alphaAnnualized * 100).toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">R-Squared</div>
                <div className="font-mono text-base font-bold text-foreground">
                  {(analytics.capm.rSquared * 100).toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">
                  Correlation (r)
                </div>
                <div className="font-mono text-base font-bold text-foreground">
                  {analytics.capm.correlation.toFixed(3)}
                </div>
              </div>
            </div>

            {isAnalyst ? (
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs sm:grid-cols-4 tabular-nums">
                <div>
                  <span className="text-muted-foreground">SE(β): </span>
                  <span className="font-mono font-semibold">
                    {analytics.capm.seBeta.toFixed(4)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">t-stat(β): </span>
                  <span className="font-mono font-semibold">
                    {analytics.capm.tStatBeta.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">t-stat(α): </span>
                  <span className="font-mono font-semibold">
                    {analytics.capm.tStatAlpha.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Resid SE: </span>
                  <span className="font-mono font-semibold">
                    {(analytics.capm.residualStdError * 100).toFixed(3)}%
                  </span>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <ModeCallout
          explorerTitle="What Beta, Alpha, and R² Tell You"
          explorerBody={`Each blue dot is one trading day comparing SPY (horizontal) against ${detail.asset.symbol} (vertical). The red line's slope is Beta (${analytics.capm.beta.toFixed(2)}): if SPY rises 1%, ${detail.asset.symbol} moves roughly ${analytics.capm.beta.toFixed(2)}% on average. R² (${(analytics.capm.rSquared * 100).toFixed(1)}%) tells you how much of its swings come from the broad market versus company-specific news.`}
          explorerFormula={`Daily Move ≈ Alpha (${(analytics.capm.alphaDaily * 100).toFixed(3)}%) + Beta (${analytics.capm.beta.toFixed(2)}) × SPY Move`}
          analystTitle="CAPM Single-Factor OLS Specification & Inference"
          analystBody={`Ordinary Least Squares regression decomposes ${detail.asset.symbol} log returns into systematic market exposure (β = ${analytics.capm.beta.toFixed(3)}, t = ${analytics.capm.tStatBeta.toFixed(2)}) and idiosyncratic residual variance (1 − R² = ${((1 - analytics.capm.rSquared) * 100).toFixed(1)}%).`}
          analystLatex="r_{i,t} = \alpha_i + \beta_i r_{m,t} + \varepsilon_{i,t}, \qquad \hat{\beta}_i = \frac{\sum (r_{m,t}-\bar{r}_m)(r_{i,t}-\bar{r}_i)}{\sum (r_{m,t}-\bar{r}_m)^2}, \qquad R^2 = r_{i,m}^2"
        />
      </div>
    </div>
  );
}
