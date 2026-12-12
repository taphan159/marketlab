'use client';

import * as React from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { AssetMetadata } from '@/lib/db/types';

interface TickerSelectorProps {
  assets: readonly AssetMetadata[];
  value: string;
  onChange: (symbol: string) => void;
  label?: string;
}

export function TickerSelector({
  assets,
  value,
  onChange,
  label = 'Active Ticker',
}: TickerSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        {label}
      </span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          aria-label={label}
          data-testid="ticker-selector"
          className="h-10 min-w-[170px] bg-card font-medium sm:h-9 sm:min-w-[200px]"
        >
          <SelectValue placeholder="Select ticker" />
        </SelectTrigger>
        <SelectContent>
          {assets.map((asset) => (
            <SelectItem key={asset.symbol} value={asset.symbol}>
              <span className="font-mono font-semibold">{asset.symbol}</span>
              <span className="ml-2 text-muted-foreground">{asset.name}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
