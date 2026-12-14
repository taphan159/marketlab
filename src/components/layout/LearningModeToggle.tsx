'use client';

import * as React from 'react';
import { BookOpen, GraduationCap } from 'lucide-react';
import { useLearningMode } from '@/contexts/LearningModeContext';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export function LearningModeToggle({ className }: { className?: string }) {
  const { mode, setMode } = useLearningMode();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="group"
          aria-label="Learning mode selector"
          data-testid="learning-mode-toggle"
          className={cn(
            'inline-flex items-center rounded-lg border border-border bg-muted p-0.5',
            className
          )}
        >
          <button
            type="button"
            onClick={() => setMode('explorer')}
            aria-pressed={mode === 'explorer'}
            data-testid="mode-btn-explorer"
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-8',
              mode === 'explorer'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Explorer</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('analyst')}
            aria-pressed={mode === 'analyst'}
            data-testid="mode-btn-analyst"
            className={cn(
              'inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors sm:min-h-8',
              mode === 'analyst'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <GraduationCap className="size-3.5 shrink-0" aria-hidden="true" />
            <span>Analyst</span>
          </button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <p className="font-medium">
          {mode === 'explorer'
            ? 'Explorer Mode (High School): Plain-English explanations & intuition'
            : 'Analyst Mode (University): KaTeX notation, full diagnostics & controls'}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
