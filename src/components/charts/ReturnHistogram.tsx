'use client';

import * as React from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HistogramBin } from '@/lib/quant';

interface ReturnHistogramProps {
  bins: HistogramBin[];
  historicalVar: number; // positive loss magnitude e.g. 0.032 -> -3.2%
  parametricVar: number;
}

interface HistogramDatum extends HistogramBin {
  pctCenter: number;
}

export function ReturnHistogram({
  bins,
  historicalVar,
  parametricVar,
}: ReturnHistogramProps) {
  const data = React.useMemo<HistogramDatum[]>(
    () =>
      bins.map((b) => ({
        ...b,
        pctCenter: Number((b.binCenter * 100).toFixed(2)),
      })),
    [bins]
  );

  const histVarX = Number((-historicalVar * 100).toFixed(2));
  const paramVarX = Number((-parametricVar * 100).toFixed(2));

  return (
    <div
      data-testid="return-histogram-chart"
      className="h-[320px] w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 320 }}
      >
        <ComposedChart
          data={data}
          margin={{ top: 16, right: 16, bottom: 16, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="pctCenter"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            width={40}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
              borderRadius: '0.5rem',
              fontSize: '12px',
            }}
            formatter={(value, name) => {
              const num = typeof value === 'number' ? value : Number(value ?? 0);
              if (name === 'Empirical Days') {
                return [`${num} days`, name];
              }
              return [`${num.toFixed(1)} expected`, name];
            }}
            labelFormatter={(label) => `Daily Return ≈ ${label}%`}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="count"
            name="Empirical Days"
            fill="var(--chart-1)"
            fillOpacity={0.78}
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="normalExpectedCount"
            name="Fitted Normal"
            stroke="var(--chart-4)"
            strokeWidth={2.25}
            dot={false}
            isAnimationActive={false}
          />
          <ReferenceLine
            x={histVarX}
            stroke="var(--loss-chart)"
            strokeWidth={2}
            label={{
              value: 'Hist VaR',
              position: 'top',
              fill: 'var(--loss-text)',
              fontSize: 11,
            }}
          />
          <ReferenceLine
            x={paramVarX}
            stroke="var(--chart-5)"
            strokeDasharray="4 4"
            strokeWidth={2}
            label={{
              value: 'Param VaR',
              position: 'insideTopRight',
              fill: 'var(--muted-foreground)',
              fontSize: 11,
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
