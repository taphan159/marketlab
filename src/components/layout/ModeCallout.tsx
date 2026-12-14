'use client';

import * as React from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';
import { useLearningMode } from '@/contexts/LearningModeContext';
import { cn } from '@/lib/utils';
import { MathFormula } from './MathFormula';

interface ModeCalloutProps {
  explorerTitle: string;
  explorerBody: React.ReactNode;
  explorerFormula?: string;
  analystTitle: string;
  analystBody: React.ReactNode;
  analystLatex?: string;
  className?: string;
}

export function ModeCallout({
  explorerTitle,
  explorerBody,
  explorerFormula,
  analystTitle,
  analystBody,
  analystLatex,
  className,
}: ModeCalloutProps) {
  const { isAnalyst } = useLearningMode();

  return (
    <div
      data-testid="mode-callout"
      className={cn(
        'rounded-lg border border-border bg-card p-4 text-card-foreground shadow-xs',
        className
      )}
    >
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          {isAnalyst ? (
            <GraduationCap
              className="size-4 shrink-0 text-primary-text"
              aria-hidden="true"
            />
          ) : (
            <BookOpen
              className="size-4 shrink-0 text-primary-text"
              aria-hidden="true"
            />
          )}
          <span className="text-xs font-semibold uppercase tracking-wide whitespace-nowrap text-primary-text">
            {isAnalyst ? 'Analyst Note' : 'Explorer Guide'}
          </span>
        </span>
        <span className="text-muted-foreground" aria-hidden="true">
          •
        </span>
        <h3 className="text-sm font-semibold text-foreground">
          {isAnalyst ? analystTitle : explorerTitle}
        </h3>
      </div>

      <div className="text-sm leading-relaxed text-muted-foreground">
        {isAnalyst ? analystBody : explorerBody}
      </div>

      {isAnalyst && analystLatex ? (
        <div className="mt-3 rounded-md border border-border bg-muted/60 px-3 py-2">
          <MathFormula formula={analystLatex} block />
        </div>
      ) : null}

      {!isAnalyst && explorerFormula ? (
        <div className="mt-3 rounded-md border border-border bg-muted/60 px-3 py-2 font-mono text-xs text-foreground">
          {explorerFormula}
        </div>
      ) : null}
    </div>
  );
}
