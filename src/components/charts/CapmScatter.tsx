'use client';

import * as React from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { CapmPoint } from '@/lib/quant';

interface CapmScatterProps {
  points: CapmPoint[];
  regressionLine: Array<{ x: number; y: number }>;
  symbol: string;
}

interface ScatterDatum {
  benchPct: number;
  assetPct: number;
  date?: string;
}

export function CapmScatter({
  points,
  regressionLine,
  symbol,
}: CapmScatterProps) {
  const scatterData = React.useMemo<ScatterDatum[]>(() => {
    // Keep up to ~420 evenly sampled points for crisp, fast SVG rendering
    const step = points.length > 420 ? Math.ceil(points.length / 420) : 1;
    const sampled: ScatterDatum[] = [];
    for (let i = 0; i < points.length; i += step) {
      sampled.push({
        benchPct: Number((points[i].benchmark * 100).toFixed(3)),
        assetPct: Number((points[i].asset * 100).toFixed(3)),
        date: points[i].date,
      });
    }
    return sampled;
  }, [points]);

  const segment = React.useMemo<
    readonly [{ x: number; y: number }, { x: number; y: number }] | undefined
  >(() => {
    if (regressionLine.length < 2) return undefined;
    return [
      {
        x: Number((regressionLine[0].x * 100).toFixed(3)),
        y: Number((regressionLine[0].y * 100).toFixed(3)),
      },
      {
        x: Number((regressionLine[1].x * 100).toFixed(3)),
        y: Number((regressionLine[1].y * 100).toFixed(3)),
      },
    ] as const;
  }, [regressionLine]);

  return (
    <div data-testid="capm-scatter-chart" className="h-[320px] w-full min-w-0">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 320 }}
      >
        <ScatterChart margin={{ top: 16, right: 16, bottom: 20, left: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            type="number"
            dataKey="benchPct"
            name="SPY Return"
            unit="%"
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
          />
          <YAxis
            type="number"
            dataKey="assetPct"
            name={`${symbol} Return`}
            unit="%"
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            width={48}
          />
          <ZAxis range={[20, 20]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
              borderRadius: '0.5rem',
              fontSize: '12px',
            }}
            formatter={(value, name) => {
              const num = typeof value === 'number' ? value : Number(value ?? 0);
              return [`${num.toFixed(2)}%`, String(name)];
            }}
          />
          <ReferenceLine x={0} stroke="var(--border)" />
          <ReferenceLine y={0} stroke="var(--border)" />
          <Scatter
            name="Daily Returns"
            data={scatterData}
            fill="var(--chart-1)"
            fillOpacity={0.55}
            isAnimationActive={false}
          />
          {segment ? (
            <ReferenceLine
              segment={segment}
              stroke="var(--loss-chart)"
              strokeWidth={2.5}
              ifOverflow="extendDomain"
            />
          ) : null}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
