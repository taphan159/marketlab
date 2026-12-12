'use client';

import * as React from 'react';
import katex from 'katex';
import { cn } from '@/lib/utils';

interface MathFormulaProps {
  formula: string;
  block?: boolean;
  className?: string;
}

export function MathFormula({
  formula,
  block = false,
  className,
}: MathFormulaProps) {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(formula, {
        displayMode: block,
        throwOnError: false,
        strict: 'ignore',
      });
    } catch {
      return formula;
    }
  }, [formula, block]);

  if (block) {
    return (
      <div
        className={cn(
          'max-w-full overflow-x-auto py-1 text-foreground',
          className
        )}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <span
      className={cn('inline-block align-middle text-foreground', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
