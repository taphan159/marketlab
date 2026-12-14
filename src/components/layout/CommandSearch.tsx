'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Calculator,
  Code2,
  Landmark,
  LineChart,
  TrendingUp,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { CORE_UNIVERSE, LAB_LINKS } from '@/lib/constants/universe';

interface CommandSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const LAB_ICONS = {
  risk: LineChart,
  dcf: Calculator,
  macro: Landmark,
  python: Code2,
} as const;

function exactSubstringFilter(
  value: string,
  search: string,
  keywords?: string[]
): number {
  const q = search.trim().toLowerCase();
  if (!q) return 1;
  const haystack = `${value} ${(keywords ?? []).join(' ')}`.toLowerCase();
  const tokens = q.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (!haystack.includes(token)) {
      return 0;
    }
  }
  const normalizedValue = value.toLowerCase();
  if (normalizedValue.startsWith(q)) return 1;
  if (normalizedValue.includes(q)) return 0.8;
  return 0.5;
}

export function CommandSearch({ open, onOpenChange }: CommandSearchProps) {
  const router = useRouter();

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  const navigate = React.useCallback(
    (href: string) => {
      onOpenChange(false);
      router.push(href);
    },
    [onOpenChange, router]
  );

  const tradeable = CORE_UNIVERSE.filter((a) => a.assetClass !== 'macro');
  const macro = CORE_UNIVERSE.filter((a) => a.assetClass === 'macro');

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      filter={exactSubstringFilter}
      title="Search MarketLab"
      description="Jump to any ticker, macroeconomic series, or interactive finance lab."
    >
      <CommandInput placeholder="Search tickers (NVDA, SPY, BTC-USD), macro, or labs..." />
      <CommandList>
        <CommandEmpty>No matching ticker, macro series, or lab found.</CommandEmpty>
        <CommandGroup heading="Interactive Labs">
          {LAB_LINKS.map((lab) => {
            const Icon = LAB_ICONS[lab.id];
            const href = lab.supportsSymbol
              ? `${lab.href}?symbol=NVDA`
              : lab.href;
            return (
              <CommandItem
                key={lab.id}
                value={`${lab.title} ${lab.shortTitle}`}
                keywords={[lab.href]}
                onSelect={() => navigate(href)}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span>{lab.title}</span>
                <CommandShortcut>{lab.href}</CommandShortcut>
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Equities, ETFs, Bonds, Commodities & Crypto">
          {tradeable.map((asset) => (
            <CommandItem
              key={asset.symbol}
              value={`${asset.symbol} ${asset.name}`}
              keywords={[asset.sector, asset.assetClass]}
              onSelect={() => navigate(`/ticker/${encodeURIComponent(asset.symbol)}`)}
            >
              <TrendingUp className="size-4" aria-hidden="true" />
              <span className="font-mono font-semibold">{asset.symbol}</span>
              <span className="truncate text-muted-foreground">{asset.name}</span>
              <CommandShortcut className="uppercase">
                {asset.assetClass}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Macroeconomic Series (FRED)">
          {macro.map((series) => (
            <CommandItem
              key={series.symbol}
              value={`${series.symbol} ${series.name}`}
              keywords={['macro', 'rates', 'yield', 'fed']}
              onSelect={() => navigate('/labs/macro')}
            >
              <Landmark className="size-4" aria-hidden="true" />
              <span className="font-mono font-semibold">{series.symbol}</span>
              <span className="truncate text-muted-foreground">{series.name}</span>
              <CommandShortcut>Macro Lab</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
