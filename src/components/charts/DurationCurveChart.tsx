'use client';

import * as React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BondShockPoint } from '@/lib/quant';

interface DurationCurveChartProps {
  points: BondShockPoint[];
  activeShockBps: number;
}

export function DurationCurveChart({
  points,
  activeShockBps,
}: DurationCurveChartProps) {
  return (
    <div
      data-testid="duration-curve-chart"
      className="h-[300px] w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 300 }}
      >
        <LineChart
          data={points}
          margin={{ top: 16, right: 16, bottom: 12, left: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="shockBps"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v}bp`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
          />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            width={52}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
              borderRadius: '0.5rem',
              fontSize: '12px',
            }}
            labelFormatter={(bps) =>
              `Yield Shock: ${Number(bps) > 0 ? '+' : ''}${bps} bps`
            }
            formatter={(value, name) => [
              `$${Number(value ?? 0).toFixed(2)}`,
              String(name),
            ]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <ReferenceLine
            x={activeShockBps}
            stroke="var(--chart-4)"
            strokeWidth={2}
            label={{
              value: `${activeShockBps > 0 ? '+' : ''}${activeShockBps}bp`,
              position: 'top',
              fill: 'var(--warning)',
              fontSize: 11,
            }}
          />
          <Line
            type="monotone"
            dataKey="exactPrice"
            name="Exact Bond Price"
            stroke="var(--chart-1)"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="durationApproxPrice"
            name="Duration Linear Approx"
            stroke="var(--chart-3)"
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
