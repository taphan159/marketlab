'use client';

import * as React from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Label,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface MacroSpreadPoint {
  date: string;
  fedFunds: number;
  dgs10: number;
  spread: number;
}

interface MacroSpreadChartProps {
  series: MacroSpreadPoint[];
}

export function MacroSpreadChart({ series }: MacroSpreadChartProps) {
  const sampled = React.useMemo(() => {
    const step = series.length > 260 ? Math.ceil(series.length / 260) : 1;
    const out: MacroSpreadPoint[] = [];
    for (let i = 0; i < series.length; i += step) {
      out.push(series[i]);
    }
    const last = series[series.length - 1];
    if (last && out[out.length - 1]?.date !== last.date) {
      out.push(last);
    }
    return out;
  }, [series]);

  return (
    <div data-testid="macro-spread-chart" className="h-[340px] w-full min-w-0">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 640, height: 340 }}
      >
        <ComposedChart
          data={sampled}
          margin={{ top: 14, right: 16, bottom: 28, left: 12 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="date"
            minTickGap={42}
            tickFormatter={(d: string) => d.slice(0, 7)}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
          >
            <Label
              value="Observation Date"
              position="insideBottom"
              offset={-14}
              style={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            />
          </XAxis>
          <YAxis
            tickFormatter={(v: number) => `${v.toFixed(1)}%`}
            tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
            stroke="var(--border)"
            width={56}
          >
            <Label
              value="Rate / Spread (%)"
              angle={-90}
              position="insideLeft"
              offset={2}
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
            formatter={(value, name) => [
              `${Number(value ?? 0).toFixed(2)}%`,
              String(name),
            ]}
          />
          <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: '12px' }} />
          <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1.5} />
          <Area
            type="monotone"
            dataKey="spread"
            name="10Y – Fed Funds Spread"
            fill="var(--chart-5)"
            fillOpacity={0.22}
            stroke="var(--chart-5)"
            strokeWidth={1.5}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="dgs10"
            name="10Y Treasury (DGS10)"
            stroke="var(--chart-1)"
            strokeWidth={2.25}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="fedFunds"
            name="Fed Funds (FEDFUNDS)"
            stroke="var(--chart-4)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
