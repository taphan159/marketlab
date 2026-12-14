'use client';

import * as React from 'react';
import { AlertTriangle, Info, RotateCcw } from 'lucide-react';
import { DcfHeatmap } from '@/components/charts/DcfHeatmap';
import { LabHeader } from '@/components/layout/LabHeader';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type {
  AssetMetadata,
  DcfFundamentals,
  TickerDetailData,
} from '@/lib/db/types';
import {
  computeDcfSensitivityMatrix,
  computeDcfValuation,
} from '@/lib/quant';
import { cn } from '@/lib/utils';

interface DcfLabClientProps {
  initialDetail: TickerDetailData;
  equities: AssetMetadata[];
  fallbackNotice: string | null;
}

interface SliderControlProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  testId?: string;
}

function DcfSliderControl({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
  testId,
}: SliderControlProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <span
          data-testid={testId}
          className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-bold text-foreground tabular-nums"
        >
          {valueText}
        </span>
      </div>
      <Slider
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(vals) => {
          if (typeof vals[0] === 'number') {
            onChange(vals[0]);
          }
        }}
      />
    </div>
  );
}

function getDefaults(asset: AssetMetadata): DcfFundamentals {
  return (
    asset.dcfFundamentals ?? {
      symbol: asset.symbol,
      revenue: 130_500,
      operatingMargin: 0.58,
      revenueGrowth: 0.22,
      taxRate: 0.15,
      daPercent: 0.02,
      capexPercent: 0.035,
      nwcPercent: 0.05,
      netDebt: -28_500,
      sharesOutstanding: 24_500,
      defaultWacc: 0.105,
      defaultTerminalGrowth: 0.035,
    }
  );
}

export function DcfLabClient({
  initialDetail,
  equities,
  fallbackNotice,
}: DcfLabClientProps) {
  const { isAnalyst } = useLearningMode();
  const [detail, setDetail] = React.useState<TickerDetailData>(initialDetail);
  const [notice, setNotice] = React.useState<string | null>(fallbackNotice);
  const [loading, setLoading] = React.useState(false);

  const baseline = React.useMemo(
    () => getDefaults(detail.asset),
    [detail.asset]
  );

  const [revenueGrowthPct, setRevenueGrowthPct] = React.useState<number>(
    Number((baseline.revenueGrowth * 100).toFixed(1))
  );
  const [operatingMarginPct, setOperatingMarginPct] = React.useState<number>(
    Number((baseline.operatingMargin * 100).toFixed(1))
  );
  const [waccPct, setWaccPct] = React.useState<number>(
    Number((baseline.defaultWacc * 100).toFixed(2))
  );
  const [terminalGrowthPct, setTerminalGrowthPct] = React.useState<number>(
    Number((baseline.defaultTerminalGrowth * 100).toFixed(2))
  );
  const [taxRatePct, setTaxRatePct] = React.useState<number>(
    Number((baseline.taxRate * 100).toFixed(1))
  );
  const [capexPct, setCapexPct] = React.useState<number>(
    Number((baseline.capexPercent * 100).toFixed(1))
  );
  const [horizonYears, setHorizonYears] = React.useState<number>(5);

  const applyBaseline = React.useCallback((f: DcfFundamentals) => {
    setRevenueGrowthPct(Number((f.revenueGrowth * 100).toFixed(1)));
    setOperatingMarginPct(Number((f.operatingMargin * 100).toFixed(1)));
    setWaccPct(Number((f.defaultWacc * 100).toFixed(2)));
    setTerminalGrowthPct(Number((f.defaultTerminalGrowth * 100).toFixed(2)));
    setTaxRatePct(Number((f.taxRate * 100).toFixed(1)));
    setCapexPct(Number((f.capexPercent * 100).toFixed(1)));
    setHorizonYears(5);
  }, []);

  const handleSymbolChange = React.useCallback(
    async (nextSymbol: string) => {
      setLoading(true);
      setNotice(null);
      try {
        const res = await fetch(
          `/api/market/${encodeURIComponent(nextSymbol)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          throw new Error(`Could not load DCF fundamentals for ${nextSymbol}`);
        }
        const nextDetail = (await res.json()) as TickerDetailData;
        setDetail(nextDetail);
        applyBaseline(getDefaults(nextDetail.asset));
        const url = new URL(window.location.href);
        url.searchParams.set('symbol', nextDetail.asset.symbol);
        window.history.replaceState({}, '', url.toString());
      } catch (err) {
        setNotice(
          err instanceof Error ? err.message : 'Failed to switch equity ticker.'
        );
      } finally {
        setLoading(false);
      }
    },
    [applyBaseline]
  );

  const dcfInputs = React.useMemo(
    () => ({
      baseRevenue: baseline.revenue,
      revenueGrowth: revenueGrowthPct / 100,
      operatingMargin: operatingMarginPct / 100,
      taxRate: taxRatePct / 100,
      daPercent: baseline.daPercent,
      capexPercent: capexPct / 100,
      nwcPercent: baseline.nwcPercent,
      wacc: waccPct / 100,
      terminalGrowth: terminalGrowthPct / 100,
      netDebt: baseline.netDebt,
      sharesOutstanding: baseline.sharesOutstanding,
      projectionYears: horizonYears,
      currentPrice: detail.metrics.lastPrice,
    }),
    [
      baseline,
      revenueGrowthPct,
      operatingMarginPct,
      taxRatePct,
      capexPct,
      waccPct,
      terminalGrowthPct,
      horizonYears,
      detail.metrics.lastPrice,
    ]
  );

  const valuation = React.useMemo(
    () => computeDcfValuation(dcfInputs),
    [dcfInputs]
  );

  const sensitivityGrid = React.useMemo(() => {
    const waccCenter = waccPct / 100;
    const gCenter = terminalGrowthPct / 100;
    const waccValues = [-0.01, -0.005, 0, 0.005, 0.01].map((d) =>
      Math.max(0.03, Number((waccCenter + d).toFixed(4)))
    );
    const gValues = [-0.01, -0.005, 0, 0.005, 0.01].map((d) =>
      Math.max(0.005, Number((gCenter + d).toFixed(4)))
    );
    return computeDcfSensitivityMatrix(dcfInputs, waccValues, gValues);
  }, [dcfInputs, waccPct, terminalGrowthPct]);

  const isUndervalued = valuation.valid && valuation.upsidePercent >= 0;

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <LabHeader
        title="Finance Valuation Lab (DCF)"
        explorerSubtitle={`Estimate what ${detail.asset.symbol} is truly worth per share by adjusting sales growth, profit margins, and discount rate (WACC).`}
        analystSubtitle={`Interactive unlevered FCFF discounted cash flow valuation, Gordon Growth terminal value bridge, margin of safety, and 2D WACC-vs-g sensitivity matrix for ${detail.asset.symbol}.`}
        dataSource={detail.dataSource}
        activeSymbol={detail.asset.symbol}
        assets={equities}
        onSymbolChange={handleSymbolChange}
        rightSlot={
          <div className="flex items-center gap-2">
            {loading ? <Badge variant="secondary">Loading...</Badge> : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => applyBaseline(baseline)}
              className="h-9 gap-1.5"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Baseline</span>
            </Button>
          </div>
        }
      />

      {notice ? (
        <Alert className="mb-6">
          <Info className="size-4 text-primary-text" aria-hidden="true" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      ) : null}

      {!valuation.valid ? (
        <Alert variant="destructive" className="mb-6">
          <AlertTriangle className="size-4" aria-hidden="true" />
          <AlertDescription>{valuation.errorReason}</AlertDescription>
        </Alert>
      ) : null}

      {/* Valuation Headline KPI Strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 tabular-nums">
        <Card className="shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Implied Fair Value / Share
            </div>
            <div
              data-testid="dcf-fair-value"
              className={cn(
                'mt-1.5 font-mono text-2xl font-bold',
                valuation.valid
                  ? isUndervalued
                    ? 'text-gain-text'
                    : 'text-loss-text'
                  : 'text-muted-foreground'
              )}
            >
              {valuation.valid
                ? `$${valuation.impliedSharePrice.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : 'Invalid'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              Market: $
              {detail.metrics.lastPrice.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Implied Upside / Downside
            </div>
            <div
              data-testid="dcf-upside"
              className={cn(
                'mt-1.5 font-mono text-2xl font-bold',
                valuation.valid
                  ? isUndervalued
                    ? 'text-gain-text'
                    : 'text-loss-text'
                  : 'text-muted-foreground'
              )}
            >
              {valuation.valid
                ? `${valuation.upsidePercent >= 0 ? '+' : ''}${(valuation.upsidePercent * 100).toFixed(1)}%`
                : '—'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {valuation.valid
                ? isUndervalued
                  ? 'Trading below intrinsic estimate'
                  : 'Trading above intrinsic estimate'
                : 'Adjust WACC > g'}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Margin of Safety
            </div>
            <div
              data-testid="dcf-margin-safety"
              className={cn(
                'mt-1.5 font-mono text-2xl font-bold',
                valuation.marginOfSafety >= 0
                  ? 'text-gain-text'
                  : 'text-loss-text'
              )}
            >
              {valuation.valid
                ? `${valuation.marginOfSafety >= 0 ? '+' : ''}${(valuation.marginOfSafety * 100).toFixed(1)}%`
                : '—'}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              (Fair Value − Price) ÷ Fair Value
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-4">
            <div className="text-xs font-medium text-muted-foreground">
              Enterprise / Equity Value
            </div>
            <div className="mt-1.5 font-mono text-xl font-bold text-foreground">
              {valuation.valid
                ? `$${(valuation.enterpriseValue / 1000).toLocaleString('en-US', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}B`
                : '—'}
            </div>
            <div className="mt-1 font-mono text-xs text-muted-foreground">
              Eq:{' '}
              {valuation.valid
                ? `$${(valuation.equityValue / 1000).toLocaleString('en-US', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}B`
                : '—'}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Sandbox Grid: Controls + Heatmap/Bridge */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sliders Panel */}
        <Card className="shadow-xs lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Model Assumptions ({detail.asset.symbol})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <DcfSliderControl
              label="Revenue Growth (CAGR)"
              valueText={`${revenueGrowthPct.toFixed(1)}%`}
              value={revenueGrowthPct}
              min={-5}
              max={40}
              step={0.5}
              onChange={setRevenueGrowthPct}
              testId="slider-readout-growth"
            />

            <DcfSliderControl
              label="Operating (EBIT) Margin"
              valueText={`${operatingMarginPct.toFixed(1)}%`}
              value={operatingMarginPct}
              min={5}
              max={70}
              step={0.5}
              onChange={setOperatingMarginPct}
              testId="slider-readout-margin"
            />

            <DcfSliderControl
              label="WACC (Discount Rate)"
              valueText={`${waccPct.toFixed(2)}%`}
              value={waccPct}
              min={5}
              max={18}
              step={0.25}
              onChange={setWaccPct}
              testId="slider-readout-wacc"
            />

            <DcfSliderControl
              label="Terminal Growth Rate (g)"
              valueText={`${terminalGrowthPct.toFixed(2)}%`}
              value={terminalGrowthPct}
              min={0.5}
              max={5.5}
              step={0.25}
              onChange={setTerminalGrowthPct}
              testId="slider-readout-terminal"
            />

            {isAnalyst ? (
              <div className="space-y-4 border-t border-border pt-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-primary-text">
                  Analyst Reinvestment &amp; Horizon Controls
                </div>

                <DcfSliderControl
                  label="Effective Tax Rate"
                  valueText={`${taxRatePct.toFixed(1)}%`}
                  value={taxRatePct}
                  min={10}
                  max={35}
                  step={0.5}
                  onChange={setTaxRatePct}
                />

                <DcfSliderControl
                  label="CapEx (% of Revenue)"
                  valueText={`${capexPct.toFixed(1)}%`}
                  value={capexPct}
                  min={1}
                  max={25}
                  step={0.5}
                  onChange={setCapexPct}
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Explicit Horizon
                  </span>
                  <div className="inline-flex rounded-md border border-border bg-muted p-0.5">
                    {[5, 7, 10].map((yrs) => (
                      <button
                        key={yrs}
                        type="button"
                        onClick={() => setHorizonYears(yrs)}
                        className={cn(
                          'min-h-8 rounded px-2.5 font-mono text-xs font-medium',
                          horizonYears === yrs
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        {yrs}Y
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-3 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs tabular-nums">
              <div>
                <div className="text-muted-foreground">Base Rev</div>
                <div className="font-mono font-semibold">
                  ${(baseline.revenue / 1000).toFixed(1)}B
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Net Debt</div>
                <div className="font-mono font-semibold">
                  {baseline.netDebt < 0 ? '-' : ''}$
                  {(Math.abs(baseline.netDebt) / 1000).toFixed(1)}B
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Shares</div>
                <div className="font-mono font-semibold">
                  {(baseline.sharesOutstanding / 1000).toFixed(2)}B
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Heatmap & EV Bridge */}
        <div className="space-y-6 lg:col-span-7 min-w-0">
          <Card className="shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                2D Sensitivity Heatmap: WACC vs. Terminal Growth (Implied Share Price)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <DcfHeatmap
                grid={sensitivityGrid}
                activeWacc={Number((waccPct / 100).toFixed(4))}
                activeTerminalGrowth={Number((terminalGrowthPct / 100).toFixed(4))}
                currentPrice={detail.metrics.lastPrice}
              />
            </CardContent>
          </Card>

          {valuation.valid ? (
            <Card className="shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Enterprise-to-Equity Value Bridge ($M)
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-5 tabular-nums">
                <div className="rounded-md border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    PV of FCFF ({horizonYears}Y)
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold">
                    ${Math.round(valuation.sumPvFcff).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    PV Terminal Value
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold">
                    ${Math.round(valuation.pvTerminalValue).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Enterprise Value
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold">
                    ${Math.round(valuation.enterpriseValue).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-muted/30 p-2.5">
                  <div className="text-[11px] text-muted-foreground">
                    Less: Net Debt
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold">
                    {baseline.netDebt < 0 ? '+' : '-'}$
                    {Math.abs(baseline.netDebt).toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-primary/40 bg-accent/40 p-2.5">
                  <div className="text-[11px] text-primary-text font-medium">
                    Equity Value
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-primary-text">
                    ${Math.round(valuation.equityValue).toLocaleString()}
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Explicit Cash-Flow Projection Table */}
      {valuation.valid ? (
        <Card className="mt-6 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {horizonYears}-Year Unlevered Free Cash Flow Projection ($M)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Year</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">EBIT</TableHead>
                    <TableHead className="text-right">NOPAT</TableHead>
                    <TableHead className="text-right">+ D&amp;A</TableHead>
                    <TableHead className="text-right">- CapEx</TableHead>
                    <TableHead className="text-right">- ΔNWC</TableHead>
                    <TableHead className="text-right font-semibold">
                      FCFF
                    </TableHead>
                    <TableHead className="text-right">PV(FCFF)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums font-mono text-xs">
                  {valuation.projections.map((row) => (
                    <TableRow key={row.year}>
                      <TableCell className="font-semibold">
                        Year {row.year}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.revenue).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.ebit).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.nopat).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.da).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.capex).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.deltaNwc).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary-text">
                        ${Math.round(row.fcff).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        ${Math.round(row.pvFcff).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6">
        <ModeCallout
          explorerTitle="Why Small Changes to WACC or Growth Matter So Much"
          explorerBody="A Discounted Cash Flow (DCF) model prices a business by adding up all the cash it can generate in the future and translating future dollars into today's dollars using WACC (your required return). Notice in the heatmap how lowering WACC by even 1% boosts fair value dramatically!"
          explorerFormula="Fair Value per Share = (Today's Value of Future Cash Flows − Net Debt) ÷ Total Shares"
          analystTitle="Unlevered FCFF & Gordon Growth Terminal Value Specification"
          analystBody={
            <>
              With explicit horizon T = {horizonYears} years,{' '}
              <span className="font-mono text-foreground">
                FCFF<sub>t</sub> = EBIT<sub>t</sub>(1 − τ) + D&amp;A<sub>t</sub>{' '}
                − CapEx<sub>t</sub> − ΔNWC<sub>t</sub>
              </span>{' '}
              is discounted at WACC ({waccPct.toFixed(2)}%). Terminal value
              accounts for{' '}
              {valuation.valid && valuation.enterpriseValue > 0
                ? (
                    (valuation.pvTerminalValue / valuation.enterpriseValue) *
                    100
                  ).toFixed(1)
                : '0.0'}
              % of Enterprise Value.
            </>
          }
          analystLatex="EV = \sum_{t=1}^{T} \frac{\text{FCFF}_t}{(1+\text{WACC})^t} + \frac{\text{FCFF}_T(1+g)}{(\text{WACC}-g)(1+\text{WACC})^T}, \qquad P_0^* = \frac{EV - \text{NetDebt}}{\text{Shares}}"
        />
      </div>
    </div>
  );
}
