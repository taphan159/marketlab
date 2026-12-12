'use client';

import * as React from 'react';
import { Info } from 'lucide-react';
import { MathFormula } from '@/components/layout/MathFormula';
import { Card, CardContent } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { AssetRiskSummary } from '@/lib/db/types';
import { cn } from '@/lib/utils';

interface RiskMetricsStripProps {
  metrics: AssetRiskSummary;
}

export function RiskMetricsStrip({ metrics }: RiskMetricsStripProps) {
  const { isAnalyst } = useLearningMode();

  const cards = [
    {
      label: isAnalyst ? 'Annualized Return (CAGR)' : 'Yearly Return (Avg)',
      value: `${metrics.annualizedReturn >= 0 ? '+' : ''}${(metrics.annualizedReturn * 100).toFixed(2)}%`,
      tone:
        metrics.annualizedReturn >= 0 ? 'text-gain-text' : 'text-loss-text',
      explorerHint:
        'Compound annual growth rate over the full 5-year history.',
      latex: '(P_T/P_0)^{252/n} - 1',
    },
    {
      label: isAnalyst ? 'Annualized Volatility (σ)' : 'Price Volatility (Risk)',
      value: `${(metrics.annualizedVolatility * 100).toFixed(2)}%`,
      tone: 'text-foreground',
      explorerHint:
        'Measures how sharply prices bounce up and down over a year.',
      latex: '\\sqrt{252}\\cdot s_{r}',
    },
    {
      label: 'Max Drawdown',
      value: `${(metrics.maxDrawdown * 100).toFixed(2)}%`,
      tone: 'text-loss-text',
      explorerHint:
        'Worst peak-to-bottom drop an investor experienced during the 5-year window.',
      latex: '\\min_t\\left(\\frac{P_t - \\max_{s\\le t} P_s}{\\max_{s\\le t} P_s}\\right)',
    },
    {
      label: 'Sharpe Ratio',
      value: metrics.sharpeRatio.toFixed(2),
      tone:
        metrics.sharpeRatio >= 1
          ? 'text-gain-text'
          : metrics.sharpeRatio < 0
            ? 'text-loss-text'
            : 'text-foreground',
      explorerHint:
        'Extra return earned above safe Fed rates per unit of risk. Above 1.0 is strong.',
      latex: '\\frac{252\\,\\bar{r} - r_f}{\\sigma_{\\text{ann}}}',
    },
    {
      label: 'Beta vs SPY',
      value:
        metrics.betaVsSpy !== null ? metrics.betaVsSpy.toFixed(2) : '—',
      tone: 'text-foreground',
      explorerHint:
        'How strongly this asset moves with the S&P 500 (1.0 = moves in lockstep).',
      latex: '\\frac{\\operatorname{Cov}(r_i, r_{\\text{SPY}})}{\\operatorname{Var}(r_{\\text{SPY}})}',
    },
  ];

  return (
    <section aria-label="Five-year risk metrics strip" className="mt-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label} className="shadow-xs">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Explain ${card.label}`}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Info className="size-3.5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    {card.explorerHint}
                  </TooltipContent>
                </Tooltip>
              </div>

              <div
                className={cn(
                  'mt-2 font-mono text-xl font-bold tabular-nums',
                  card.tone
                )}
              >
                {card.value}
              </div>

              {isAnalyst ? (
                <div className="mt-2 border-t border-border/70 pt-2 text-[11px]">
                  <MathFormula formula={card.latex} />
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                  {card.explorerHint}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
