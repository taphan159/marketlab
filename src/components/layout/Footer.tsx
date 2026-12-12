import Link from 'next/link';
import { TrendingUp } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-12 border-t border-border bg-card/70">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4 text-primary-text" aria-hidden="true" />
          <span className="font-semibold text-foreground">MarketLab</span>
          <span>•</span>
          <span>
            Financial Education Platform (High School & University Quantitative Labs)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="hover:text-foreground">
            Overview
          </Link>
          <Link href="/labs/risk?symbol=NVDA" className="hover:text-foreground">
            Stats & CAPM
          </Link>
          <Link href="/labs/dcf?symbol=NVDA" className="hover:text-foreground">
            DCF Valuation
          </Link>
          <Link href="/labs/macro" className="hover:text-foreground">
            Macro & Bonds
          </Link>
          <Link href="/labs/python?symbol=NVDA" className="hover:text-foreground">
            Python Sandbox
          </Link>
        </div>
      </div>
    </footer>
  );
}
