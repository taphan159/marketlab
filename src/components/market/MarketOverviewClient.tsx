'use client';

import * as React from 'react';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Badge } from '@/components/ui/badge';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { MarketOverviewData } from '@/lib/db/types';
import { LabLaunchCards } from './LabLaunchCards';
import { MacroSnapshotStrip } from './MacroSnapshotStrip';
import { UniverseTable } from './UniverseTable';

interface MarketOverviewClientProps {
  data: MarketOverviewData;
}

export function MarketOverviewClient({ data }: MarketOverviewClientProps) {
  const { isAnalyst } = useLearningMode();

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Market Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAnalyst
              ? 'Cross-asset risk, CAPM beta, and macro rate snapshot computed from 5-year daily adjusted EOD series.'
              : 'Track major stocks, ETFs, bonds, gold, Bitcoin, and interest rates — then open any ticker in an interactive lab.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="font-medium">
            {isAnalyst ? 'Analyst Mode' : 'Explorer Mode'}
          </Badge>
          <Badge variant="outline" className="font-mono text-xs tabular-nums">
            As of {data.asOfDate} •{' '}
            {data.dataSource === 'supabase' ? 'Supabase Live' : 'Offline Seed (5Y)'}
          </Badge>
        </div>
      </div>

      <MacroSnapshotStrip
        tickers={data.tickers}
        macroSnapshot={data.macroSnapshot}
      />

      <UniverseTable tickers={data.tickers} />

      <div className="mt-6">
        <ModeCallout
          explorerTitle="How to read Risk, Sharpe & Beta"
          explorerBody="Risk (Volatility) shows how bouncy a price is over a year. Sharpe measures how much reward you got for taking that risk. Beta compares a stock's daily moves to the S&P 500 (SPY): Beta 1.7 means it tends to swing ~70% harder than the market."
          explorerFormula="Sharpe ≈ (Annual Return − Fed Rate) ÷ Annual Volatility"
          analystTitle="Cross-Sectional Risk & CAPM Benchmark Conventions"
          analystBody="All metrics use 5-year daily log returns (252 trading days/year). Excess returns for Sharpe ratios are anchored to the latest FEDFUNDS rate; betas represent OLS slopes of daily asset log returns regressed against SPY."
          analystLatex="S = \frac{252\,\bar{r} - r_f}{\sqrt{252}\,s_r}, \qquad \beta_i = \frac{\operatorname{Cov}(r_i, r_m)}{\operatorname{Var}(r_m)}"
        />
      </div>

      <LabLaunchCards />
    </div>
  );
}
