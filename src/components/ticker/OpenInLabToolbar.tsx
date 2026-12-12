'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Calculator,
  Code2,
  Landmark,
  LineChart,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OpenInLabToolbarProps {
  symbol: string;
  dcfEligible: boolean;
}

export function OpenInLabToolbar({
  symbol,
  dcfEligible,
}: OpenInLabToolbarProps) {
  const encoded = encodeURIComponent(symbol);

  return (
    <div
      data-testid="open-in-lab-toolbar"
      className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3 shadow-xs"
    >
      <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Open in Lab:
      </span>

      <Button asChild size="sm" variant="default" className="min-h-9 gap-1.5">
        <Link href={`/labs/risk?symbol=${encoded}`}>
          <LineChart className="size-4" aria-hidden="true" />
          <span>Stats &amp; CAPM Lab</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </Button>

      <Button
        asChild
        size="sm"
        variant={dcfEligible ? 'default' : 'outline'}
        className="min-h-9 gap-1.5"
      >
        <Link href={`/labs/dcf?symbol=${encoded}`}>
          <Calculator className="size-4" aria-hidden="true" />
          <span>{dcfEligible ? 'DCF Valuation Lab' : 'DCF Lab (Equities)'}</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </Button>

      <Button asChild size="sm" variant="outline" className="min-h-9 gap-1.5">
        <Link href={`/labs/python?symbol=${encoded}`}>
          <Code2 className="size-4" aria-hidden="true" />
          <span>Python Sandbox</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </Button>

      <Button asChild size="sm" variant="outline" className="min-h-9 gap-1.5">
        <Link href="/labs/macro">
          <Landmark className="size-4" aria-hidden="true" />
          <span>Macro &amp; Yield Lab</span>
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}
