'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type { AssetMetadata, DataSourceMode } from '@/lib/db/types';
import { TickerSelector } from './TickerSelector';

interface LabHeaderProps {
  title: string;
  explorerSubtitle: string;
  analystSubtitle: string;
  dataSource: DataSourceMode;
  activeSymbol?: string;
  assets?: readonly AssetMetadata[];
  onSymbolChange?: (symbol: string) => void;
  rightSlot?: React.ReactNode;
}

export function LabHeader({
  title,
  explorerSubtitle,
  analystSubtitle,
  dataSource,
  activeSymbol,
  assets,
  onSymbolChange,
  rightSlot,
}: LabHeaderProps) {
  const { isAnalyst } = useLearningMode();

  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-border pb-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Link
            href={activeSymbol ? `/ticker/${encodeURIComponent(activeSymbol)}` : '/'}
            className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>
              {activeSymbol ? `Back to ${activeSymbol} Hub` : 'Back to Overview'}
            </span>
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-foreground">{title}</span>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="font-medium">
            {isAnalyst ? 'Analyst Mode' : 'Explorer Mode'}
          </Badge>
          <Badge variant="outline" className="font-mono text-[11px]">
            {dataSource === 'supabase' ? 'Supabase Live' : 'Offline Seed • 5Y'}
          </Badge>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-muted-foreground">
            {isAnalyst ? analystSubtitle : explorerSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {assets && activeSymbol && onSymbolChange ? (
            <TickerSelector
              assets={assets}
              value={activeSymbol}
              onChange={onSymbolChange}
            />
          ) : null}
          {rightSlot}
        </div>
      </div>
    </div>
  );
}
