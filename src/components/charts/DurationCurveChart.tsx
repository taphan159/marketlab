'use client';

import * as React from 'react';
import {
  CartesianGrid,
  Label,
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
      className="h-[320px] w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 320 }}
      >
        <LineChart
          data={points}
          margin={{ top: 18, right: 16, bottom: 28, left: 16 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="shockBps"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v: number) => `${v > 0 ? '+' : ''}${v}bp`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
          >
            <Label
              value="Yield Shock (bps)"
              position="insideBottom"
              offset={-14}
              style={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            />
          </XAxis>
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => `$${v.toFixed(0)}`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            width={62}
          >
            <Label
              value="Bond Price ($)"
              angle={-90}
              position="insideLeft"
              offset={0}
              style={{
                textAnchor: 'middle',
                fontSize: 11,
                fill: 'var(--muted-foreground)',
              }}
            />
          </YAxis>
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
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: '12px' }} />
          <ReferenceLine
            x={activeShockBps}
            stroke="var(--chart-4)"
            strokeWidth={2}
            label={{
              value: `${activeShockBps > 0 ? '+' : ''}${activeShockBps}bp`,
              position: 'insideTopRight',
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
