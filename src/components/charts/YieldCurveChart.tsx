'use client';

import * as React from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { YieldCurveRegimeId, YieldCurveSnapshot } from '@/lib/db/types';

interface YieldCurveChartProps {
  curves: YieldCurveSnapshot[];
  visibleRegimes: YieldCurveRegimeId[];
}

const REGIME_COLORS: Record<YieldCurveRegimeId, string> = {
  current: 'var(--chart-1)',
  inverted_2023: 'var(--chart-3)',
  low_rate_2021: 'var(--chart-2)',
};

export function YieldCurveChart({
  curves,
  visibleRegimes,
}: YieldCurveChartProps) {
  const data = React.useMemo(() => {
    const base = curves[0];
    if (!base) return [];
    return base.points.map((pt, idx) => {
      const row: Record<string, string | number> = { tenor: pt.tenor };
      for (const curve of curves) {
        row[curve.regimeId] = curve.points[idx]?.yieldPercent ?? 0;
      }
      return row;
    });
  }, [curves]);

  return (
    <div data-testid="yield-curve-chart" className="h-[320px] w-full min-w-0">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 320 }}
      >
        <LineChart
          data={data}
          margin={{ top: 16, right: 16, bottom: 12, left: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="tenor"
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
          />
          <YAxis
            domain={[0, 6]}
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            width={44}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--foreground)',
              borderRadius: '0.5rem',
              fontSize: '12px',
            }}
            formatter={(value, name) => [
              `${Number(value ?? 0).toFixed(2)}%`,
              String(name),
            ]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          {curves
            .filter((c) => visibleRegimes.includes(c.regimeId))
            .map((curve) => (
              <Line
                key={curve.regimeId}
                type="monotone"
                dataKey={curve.regimeId}
                name={curve.label}
                stroke={REGIME_COLORS[curve.regimeId]}
                strokeWidth={curve.regimeId === 'current' ? 2.75 : 2}
                strokeDasharray={
                  curve.regimeId === 'current' ? undefined : '5 4'
                }
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
