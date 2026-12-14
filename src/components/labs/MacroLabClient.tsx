'use client';

import * as React from 'react';
import { DurationCurveChart } from '@/components/charts/DurationCurveChart';
import { MacroSpreadChart } from '@/components/charts/MacroSpreadChart';
import { YieldCurveChart } from '@/components/charts/YieldCurveChart';
import { LabHeader } from '@/components/layout/LabHeader';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { MacroLabData, YieldCurveRegimeId } from '@/lib/db/types';
import {
  computeBondDuration,
  computeBondPrice,
  computeBondPriceShockCurve,
} from '@/lib/quant';
import { cn } from '@/lib/utils';

interface MacroLabClientProps {
  data: MacroLabData;
}

const SHOCK_GRID_BPS = [
  -300, -250, -200, -150, -100, -50, 0, 50, 100, 150, 200, 250, 300,
];

export function MacroLabClient({ data }: MacroLabClientProps) {
  const { isAnalyst } = useLearningMode();

  const [visibleRegimes, setVisibleRegimes] = React.useState<
    YieldCurveRegimeId[]
  >(['current', 'inverted_2023']);

  // Bond Duration Simulator state
  const [couponPct, setCouponPct] = React.useState<number>(4.25);
  const [maturityYears, setMaturityYears] = React.useState<number>(10);
  const [baseYtmPct, setBaseYtmPct] = React.useState<number>(4.28);
  const [shockBps, setShockBps] = React.useState<number>(100);
  const [frequency, setFrequency] = React.useState<1 | 2>(2);
  const [faceValue, setFaceValue] = React.useState<number>(1000);

  const toggleRegime = (id: YieldCurveRegimeId) => {
    setVisibleRegimes((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const currentCurve =
    data.yieldCurves.find((c) => c.regimeId === 'current') ??
    data.yieldCurves[0];
  const y10 =
    currentCurve?.points.find((p) => p.tenor === '10Y')?.yieldPercent ?? 4.28;
  const y2 =
    currentCurve?.points.find((p) => p.tenor === '2Y')?.yieldPercent ?? 3.92;
  const spread10Y2Y = Number((y10 - y2).toFixed(2));

  const latestSpread =
    data.spreadSeries[data.spreadSeries.length - 1] ?? {
      date: '2026-12-11',
      fedFunds: 3.75,
      dgs10: 4.28,
      spread: 0.53,
    };
  const invertedDays = data.spreadSeries.filter((p) => p.spread < 0).length;

  const bondAnalytics = React.useMemo(() => {
    const coupon = couponPct / 100;
    const baseYtm = baseYtmPct / 100;
    const dy = shockBps / 10000;
    const shockedYtm = Math.max(0.0005, baseYtm + dy);

    const baseMetrics = computeBondDuration(
      faceValue,
      coupon,
      baseYtm,
      maturityYears,
      frequency
    );
    const exactShockedPrice = computeBondPrice(
      faceValue,
      coupon,
      shockedYtm,
      maturityYears,
      frequency
    );
    const durationApproxPrice =
      baseMetrics.price * (1 - baseMetrics.modifiedDuration * dy);
    const convexityApproxPrice =
      baseMetrics.price *
      (1 -
        baseMetrics.modifiedDuration * dy +
        0.5 * baseMetrics.convexity * dy * dy);
    const shockCurve = computeBondPriceShockCurve(
      faceValue,
      coupon,
      baseYtm,
      maturityYears,
      SHOCK_GRID_BPS,
      frequency
    );

    return {
      baseMetrics,
      exactShockedPrice,
      durationApproxPrice,
      convexityApproxPrice,
      exactDollarChange: exactShockedPrice - baseMetrics.price,
      exactPctChange:
        baseMetrics.price > 0
          ? (exactShockedPrice - baseMetrics.price) / baseMetrics.price
          : 0,
      shockCurve,
    };
  }, [couponPct, baseYtmPct, shockBps, maturityYears, frequency, faceValue]);

  const bondGain = bondAnalytics.exactDollarChange >= 0;

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <LabHeader
        title="Economics & Macro Lab"
        explorerSubtitle="Explore how the US Treasury yield curve signals economic cycles and test why long-term bond prices rise or fall when interest rates move."
        analystSubtitle="CMT Treasury term structure regimes, Fed Funds–10Y policy spread history, Macaulay/Modified duration, convexity, and interest-rate shock sensitivity."
        dataSource={data.dataSource}
      />

      {/* Macro & Yield Curve Charts */}
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card className="shadow-xs min-w-0">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                US Treasury Yield Curve (1M – 30Y)
              </CardTitle>
              <Badge
                variant={spread10Y2Y >= 0 ? 'secondary' : 'destructive'}
                className="font-mono text-xs tabular-nums"
              >
                10Y–2Y: {spread10Y2Y >= 0 ? '+' : ''}
                {Math.round(spread10Y2Y * 100)} bps (
                {spread10Y2Y >= 0 ? 'Normal' : 'Inverted'})
              </Badge>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.yieldCurves.map((curve) => {
                const active = visibleRegimes.includes(curve.regimeId);
                const swatchColor =
                  curve.regimeId === 'current'
                    ? 'bg-chart-1'
                    : curve.regimeId === 'inverted_2023'
                      ? 'bg-chart-3'
                      : 'bg-chart-2';
                const activeRing =
                  curve.regimeId === 'current'
                    ? 'border-blue-600/70 bg-blue-500/10 text-foreground dark:border-blue-400/70'
                    : curve.regimeId === 'inverted_2023'
                      ? 'border-red-600/70 bg-red-500/10 text-foreground dark:border-red-400/70'
                      : 'border-emerald-600/70 bg-emerald-500/10 text-foreground dark:border-emerald-400/70';
                return (
                  <Button
                    key={curve.regimeId}
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-pressed={active}
                    onClick={() => toggleRegime(curve.regimeId)}
                    className={cn(
                      'min-h-10 gap-1.5 px-2.5 text-xs sm:min-h-8',
                      active
                        ? `${activeRing} font-semibold`
                        : 'text-muted-foreground opacity-75'
                    )}
                  >
                    <span
                      className={cn('size-2 rounded-full', swatchColor)}
                      aria-hidden="true"
                    />
                    <span>{curve.label}</span>
                  </Button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-1">
            <YieldCurveChart
              curves={data.yieldCurves}
              visibleRegimes={visibleRegimes}
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {isAnalyst
                ? currentCurve?.descriptionAnalyst
                : currentCurve?.descriptionExplorer}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-xs min-w-0">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Fed Funds vs. 10Y Treasury Spread (5Y)
              </CardTitle>
              <span
                className={cn(
                  'rounded px-2 py-0.5 font-mono text-xs font-semibold tabular-nums',
                  latestSpread.spread >= 0
                    ? 'bg-emerald-500/10 text-gain-text'
                    : 'bg-red-500/10 text-loss-text'
                )}
              >
                Spread: {latestSpread.spread >= 0 ? '+' : ''}
                {latestSpread.spread.toFixed(2)}%
              </span>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded border border-border bg-muted/30 px-2.5 py-1.5">
                <div className="text-muted-foreground">FEDFUNDS</div>
                <div className="font-mono font-bold">
                  {latestSpread.fedFunds.toFixed(2)}%
                </div>
              </div>
              <div className="rounded border border-border bg-muted/30 px-2.5 py-1.5">
                <div className="text-muted-foreground">DGS10</div>
                <div className="font-mono font-bold">
                  {latestSpread.dgs10.toFixed(2)}%
                </div>
              </div>
              <div className="rounded border border-border bg-muted/30 px-2.5 py-1.5">
                <div className="text-muted-foreground">Inverted Days</div>
                <div className="font-mono font-bold">{invertedDays}</div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-1">
            <MacroSpreadChart series={data.spreadSeries} />
          </CardContent>
        </Card>
      </div>

      {/* Interactive Bond Duration & Price-Sensitivity Simulator */}
      <Card className="shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-lg">
            Bond Duration &amp; Interest-Rate Shock Simulator
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Controls */}
            <div className="space-y-5 lg:col-span-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Annual Coupon Rate</span>
                  <span className="rounded bg-muted px-2 py-0.5 font-mono font-bold tabular-nums">
                    {couponPct.toFixed(2)}%
                  </span>
                </div>
                <Slider
                  aria-label="Annual Coupon Rate"
                  min={0}
                  max={10}
                  step={0.25}
                  value={[couponPct]}
                  onValueChange={(v) =>
                    typeof v[0] === 'number' && setCouponPct(v[0])
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Years to Maturity</span>
                  <span className="rounded bg-muted px-2 py-0.5 font-mono font-bold tabular-nums">
                    {maturityYears} yrs
                  </span>
                </div>
                <Slider
                  aria-label="Years to Maturity"
                  min={1}
                  max={30}
                  step={1}
                  value={[maturityYears]}
                  onValueChange={(v) =>
                    typeof v[0] === 'number' && setMaturityYears(v[0])
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Starting Yield to Maturity (YTM)</span>
                  <span className="rounded bg-muted px-2 py-0.5 font-mono font-bold tabular-nums">
                    {baseYtmPct.toFixed(2)}%
                  </span>
                </div>
                <Slider
                  aria-label="Starting Yield to Maturity"
                  min={0.5}
                  max={10}
                  step={0.25}
                  value={[baseYtmPct]}
                  onValueChange={(v) =>
                    typeof v[0] === 'number' && setBaseYtmPct(v[0])
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Interest Rate Shock (Δy)</span>
                  <span
                    data-testid="bond-shock-readout"
                    className="rounded bg-primary/10 px-2 py-0.5 font-mono font-bold text-primary-text tabular-nums"
                  >
                    {shockBps > 0 ? '+' : ''}
                    {shockBps} bps ({shockBps >= 0 ? '+' : ''}
                    {(shockBps / 100).toFixed(2)}%)
                  </span>
                </div>
                <Slider
                  aria-label="Interest Rate Shock in basis points"
                  min={-300}
                  max={300}
                  step={25}
                  value={[shockBps]}
                  onValueChange={(v) =>
                    typeof v[0] === 'number' && setShockBps(v[0])
                  }
                />
              </div>

              {isAnalyst ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-muted-foreground">
                      Compounding:
                    </span>
                    <div className="inline-flex rounded border border-border bg-muted p-0.5">
                      <button
                        type="button"
                        onClick={() => setFrequency(2)}
                        className={cn(
                          'rounded px-2 py-1 font-medium',
                          frequency === 2
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground'
                        )}
                      >
                        Semi-annual
                      </button>
                      <button
                        type="button"
                        onClick={() => setFrequency(1)}
                        className={cn(
                          'rounded px-2 py-1 font-medium',
                          frequency === 1
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground'
                        )}
                      >
                        Annual
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-medium text-muted-foreground">
                      Par:
                    </span>
                    <div className="inline-flex rounded border border-border bg-muted p-0.5">
                      {[100, 1000].map((fv) => (
                        <button
                          key={fv}
                          type="button"
                          onClick={() => setFaceValue(fv)}
                          className={cn(
                            'rounded px-2 py-1 font-mono font-medium',
                            faceValue === fv
                              ? 'bg-primary text-primary-foreground'
                              : 'text-muted-foreground'
                          )}
                        >
                          ${fv}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Readouts & Duration Curve Chart */}
            <div className="space-y-5 lg:col-span-7 min-w-0">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="text-xs text-muted-foreground">Base Price</div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    ${bondAnalytics.baseMetrics.price.toFixed(2)}
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="text-xs text-muted-foreground">
                    Shocked Price (Exact)
                  </div>
                  <div
                    data-testid="bond-shocked-price"
                    className={cn(
                      'mt-1 font-mono text-lg font-bold',
                      bondGain ? 'text-gain-text' : 'text-loss-text'
                    )}
                  >
                    ${bondAnalytics.exactShockedPrice.toFixed(2)}
                  </div>
                  <div
                    className={cn(
                      'font-mono text-xs',
                      bondGain ? 'text-gain-text' : 'text-loss-text'
                    )}
                  >
                    {bondGain ? '+' : ''}
                    {(bondAnalytics.exactPctChange * 100).toFixed(2)}%
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="text-xs text-muted-foreground">
                    Macaulay Dur.
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    {bondAnalytics.baseMetrics.macaulayDuration.toFixed(2)}y
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="text-xs text-muted-foreground">
                    Modified Dur.
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    {bondAnalytics.baseMetrics.modifiedDuration.toFixed(2)}y
                  </div>
                </div>
              </div>

              {isAnalyst ? (
                <div className="grid grid-cols-3 gap-3 rounded-lg border border-border bg-muted/20 p-3 text-xs tabular-nums">
                  <div>
                    <span className="text-muted-foreground">
                      Duration Linear Approx:{' '}
                    </span>
                    <strong className="font-mono">
                      ${bondAnalytics.durationApproxPrice.toFixed(2)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Convexity: </span>
                    <strong className="font-mono">
                      {bondAnalytics.baseMetrics.convexity.toFixed(2)}
                    </strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">DV01: </span>
                    <strong className="font-mono">
                      ${bondAnalytics.baseMetrics.dv01.toFixed(4)}
                    </strong>
                  </div>
                </div>
              ) : null}

              <DurationCurveChart
                points={bondAnalytics.shockCurve}
                activeShockBps={shockBps}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6">
        <ModeCallout
          explorerTitle="Why Bond Prices Move Opposite to Interest Rates"
          explorerBody={`If you own a ${maturityYears}-year bond paying ${couponPct.toFixed(2)}% and market interest rates suddenly jump by +1.00%, new investors can buy better-paying bonds — so your bond's price drops roughly by its Modified Duration (${bondAnalytics.baseMetrics.modifiedDuration.toFixed(2)}%). Longer maturities mean bigger swings!`}
          explorerFormula={`Approx Price Change (%) ≈ −Modified Duration (${bondAnalytics.baseMetrics.modifiedDuration.toFixed(2)}) × Yield Change (%)`}
          analystTitle="Macaulay Duration, Modified Duration & Second-Order Convexity"
          analystBody={`Notice how the exact price curve bends above the linear duration tangent line for large rate shocks: positive convexity (${bondAnalytics.baseMetrics.convexity.toFixed(2)}) cushions downside losses during rate hikes and amplifies upside gains during rate cuts.`}
          analystLatex="\frac{\Delta P}{P} \approx -D_{\text{mod}}\,\Delta y + \frac{1}{2}\,C\,(\Delta y)^2, \qquad D_{\text{mod}} = \frac{D_{\text{mac}}}{1 + y/m}"
        />
      </div>
    </div>
  );
}
