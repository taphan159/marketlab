'use client';

import * as React from 'react';
import {
  Bar,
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
    <div data-testid="return-histogram-chart" className="w-full min-w-0">
      <div
        data-testid="var-legend-strip"
        className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums"
      >
        <span className="inline-flex items-center gap-1.5 text-loss-text font-medium">
          <span
            className="h-0.5 w-4 rounded bg-loss-chart"
            aria-hidden="true"
          />
          <span className="font-mono">Hist VaR: {histVarX.toFixed(2)}%</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground font-medium">
          <span
            className="h-0.5 w-4 border-t-2 border-dashed border-chart-5"
            aria-hidden="true"
          />
          <span className="font-mono">Param VaR: {paramVarX.toFixed(2)}%</span>
        </span>
      </div>

      <div className="h-[340px] w-full min-w-0">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 640, height: 340 }}
        >
          <ComposedChart
            data={data}
            margin={{ top: 12, right: 16, bottom: 30, left: 14 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis
              dataKey="pctCenter"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(v: number) => `${v.toFixed(1)}%`}
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              stroke="var(--border)"
            >
              <Label
                value="Daily Log Return (%)"
                position="insideBottom"
                offset={-14}
                style={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              />
            </XAxis>
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              stroke="var(--border)"
              width={54}
            >
              <Label
                value="Trading Days"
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
              formatter={(value, name) => {
                const num =
                  typeof value === 'number' ? value : Number(value ?? 0);
                if (name === 'Empirical Days') {
                  return [`${num} days`, name];
                }
                return [`${num.toFixed(1)} expected`, name];
              }}
              labelFormatter={(label) => `Daily Return ≈ ${label}%`}
            />
            <Legend verticalAlign="top" height={26} wrapperStyle={{ fontSize: '12px' }} />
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
            />
            <ReferenceLine
              x={paramVarX}
              stroke="var(--chart-5)"
              strokeDasharray="5 4"
              strokeWidth={2}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
