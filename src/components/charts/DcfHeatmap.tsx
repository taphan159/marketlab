'use client';

import * as React from 'react';
import type { DcfSensitivityGrid } from '@/lib/quant';
import { cn } from '@/lib/utils';

interface DcfHeatmapProps {
  grid: DcfSensitivityGrid;
  activeWacc: number;
  activeTerminalGrowth: number;
  currentPrice: number;
}

function getCellClass(upside: number | null): string {
  if (upside === null) {
    return 'bg-muted/60 text-muted-foreground';
  }
  if (upside >= 0.25) {
    return 'bg-emerald-600/20 text-gain-text dark:bg-emerald-500/25';
  }
  if (upside >= 0.05) {
    return 'bg-emerald-500/10 text-gain-text dark:bg-emerald-500/15';
  }
  if (upside > -0.05) {
    return 'bg-muted/40 text-foreground';
  }
  if (upside > -0.25) {
    return 'bg-red-500/10 text-loss-text dark:bg-red-500/15';
  }
  return 'bg-red-600/20 text-loss-text dark:bg-red-500/25';
}

export function DcfHeatmap({
  grid,
  activeWacc,
  activeTerminalGrowth,
  currentPrice,
}: DcfHeatmapProps) {
  return (
    <div data-testid="dcf-heatmap" className="w-full overflow-x-auto">
      <table className="w-full min-w-[480px] border-collapse text-xs tabular-nums">
        <thead>
          <tr>
            <th className="border border-border bg-muted/60 px-2.5 py-2 text-left font-semibold text-muted-foreground">
              WACC \ Terminal g
            </th>
            {grid.terminalGrowthValues.map((g) => {
              const isColActive = Math.abs(g - activeTerminalGrowth) < 1e-6;
              return (
                <th
                  key={g}
                  className={cn(
                    'border border-border px-2.5 py-2 text-center font-mono font-semibold',
                    isColActive
                      ? 'bg-primary/10 text-primary-text'
                      : 'bg-muted/40 text-foreground'
                  )}
                >
                  {(g * 100).toFixed(2)}%
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {grid.cells.map((row, rowIdx) => {
            const wacc = grid.waccValues[rowIdx];
            const isRowActive = Math.abs(wacc - activeWacc) < 1e-6;
            return (
              <tr key={wacc}>
                <th
                  scope="row"
                  className={cn(
                    'border border-border px-2.5 py-2 text-left font-mono font-semibold whitespace-nowrap',
                    isRowActive
                      ? 'bg-primary/10 text-primary-text'
                      : 'bg-muted/40 text-foreground'
                  )}
                >
                  {(wacc * 100).toFixed(2)}%
                </th>
                {row.map((cell) => {
                  const isActive =
                    Math.abs(cell.wacc - activeWacc) < 1e-6 &&
                    Math.abs(cell.terminalGrowth - activeTerminalGrowth) < 1e-6;
                  const upside = cell.upsidePercent;
                  return (
                    <td
                      key={`${cell.wacc}-${cell.terminalGrowth}`}
                      title={
                        cell.impliedSharePrice !== null && upside !== null
                          ? `WACC ${(cell.wacc * 100).toFixed(2)}%, g ${(cell.terminalGrowth * 100).toFixed(2)}%: $${cell.impliedSharePrice.toFixed(2)} (${upside >= 0 ? '+' : ''}${(upside * 100).toFixed(1)}% vs $${currentPrice.toFixed(2)})`
                          : 'Invalid: WACC must exceed terminal growth'
                      }
                      className={cn(
                        'border border-border px-2.5 py-2 text-center font-mono transition-colors',
                        getCellClass(upside),
                        isActive && 'ring-2 ring-inset ring-primary font-bold'
                      )}
                    >
                      {cell.impliedSharePrice !== null ? (
                        <div className="flex flex-col items-center leading-tight">
                          <span>${cell.impliedSharePrice.toFixed(2)}</span>
                          {upside !== null ? (
                            <span className="mt-0.5 text-[10px] opacity-85">
                              {upside >= 0 ? '+' : ''}
                              {(upside * 100).toFixed(1)}%
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span>N/A</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
