'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  Code2,
  Landmark,
  LineChart,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useLearningMode } from '@/contexts/LearningModeContext';
import { LAB_LINKS } from '@/lib/constants/universe';

const LAB_ICONS = {
  risk: LineChart,
  dcf: Calculator,
  macro: Landmark,
  python: Code2,
} as const;

export function LabLaunchCards() {
  const { isAnalyst } = useLearningMode();

  return (
    <section aria-label="Interactive Finance Labs" className="mt-8">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-foreground">
            Interactive Finance & Quant Labs
          </h2>
          <p className="text-sm text-muted-foreground">
            {isAnalyst
              ? 'Launch university-grade empirical risk, DCF valuation, yield curve, and Pyodide Python notebooks.'
              : 'Jump straight into hands-on sandboxes with plain-English guides and live sliders.'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {LAB_LINKS.map((lab) => {
          const Icon = LAB_ICONS[lab.id];
          const href = lab.supportsSymbol ? `${lab.href}?symbol=NVDA` : lab.href;
          return (
            <Link key={lab.id} href={href} className="group block">
              <Card className="flex h-full flex-col justify-between transition-colors group-hover:border-primary/60 group-hover:bg-accent/20">
                <CardHeader className="pb-3">
                  <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-accent text-primary-text">
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-base">{lab.title}</CardTitle>
                  <CardDescription className="text-xs leading-relaxed">
                    {isAnalyst ? lab.descriptionAnalyst : lab.descriptionExplorer}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text group-hover:underline">
                    <span>Open {lab.shortTitle}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
