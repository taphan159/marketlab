'use client';

import * as React from 'react';
import { Line, LineChart, YAxis } from 'recharts';

interface SparklineProps {
  data: Array<{ date: string; close: number }>;
  positive: boolean;
  width?: number;
  height?: number;
}

export function Sparkline({
  data,
  positive,
  width = 88,
  height = 28,
}: SparklineProps) {
  if (data.length < 2) {
    return <div style={{ width, height }} className="bg-muted/40 rounded" />;
  }

  const strokeColor = positive ? 'var(--gain-chart)' : 'var(--loss-chart)';

  return (
    <div
      className="inline-flex shrink-0 items-center justify-end"
      style={{ width, height }}
      aria-hidden="true"
    >
      <LineChart
        width={width}
        height={height}
        data={data}
        margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
      >
        <YAxis domain={['dataMin', 'dataMax']} hide />
        <Line
          type="monotone"
          dataKey="close"
          stroke={strokeColor}
          strokeWidth={1.75}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </div>
  );
}
