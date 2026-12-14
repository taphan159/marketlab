'use client';

import * as React from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts';
import type { OhlcvBar, ThemeMode, TimeframeRange } from '@/lib/db/types';
import {
  computeLogReturns,
  computeRollingSMA,
  computeRollingVolatility,
} from '@/lib/quant';

interface TradingViewChartProps {
  bars: OhlcvBar[];
  symbol: string;
  theme: ThemeMode;
  chartType: 'candlestick' | 'area';
  timeframe: TimeframeRange;
  showSma20: boolean;
  showSma50: boolean;
  showVolatility21: boolean;
}

interface CrosshairReadout {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma20: number | null;
  sma50: number | null;
  vol21: number | null;
}

const TIMEFRAME_BARS: Record<TimeframeRange, number> = {
  '1M': 22,
  '6M': 126,
  '1Y': 252,
  '5Y': 1260,
  MAX: Number.MAX_SAFE_INTEGER,
};

function formatNumber(val: number, symbol: string): string {
  const digits = symbol === 'BTC-USD' && val >= 1000 ? 0 : 2;
  return val.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatVolume(vol: number): string {
  if (vol >= 1_000_000_000) return `${(vol / 1_000_000_000).toFixed(2)}B`;
  if (vol >= 1_000_000) return `${(vol / 1_000_000).toFixed(2)}M`;
  if (vol >= 1_000) return `${(vol / 1_000).toFixed(1)}K`;
  return String(vol);
}

export function TradingViewChart({
  bars,
  symbol,
  theme,
  chartType,
  timeframe,
  showSma20,
  showSma50,
  showVolatility21,
}: TradingViewChartProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const visibleData = React.useMemo(() => {
    const closes = bars.map((b) => b.adjClose);
    const sma20All = computeRollingSMA(closes, 20);
    const sma50All = computeRollingSMA(closes, 50);
    const logRets = closes.length >= 2 ? computeLogReturns(closes) : [];
    const volRaw = computeRollingVolatility(logRets, 21, 252);
    // Pad volRaw by 1 to align with bars (index 0 has no prior return)
    const volAll: (number | null)[] = [null, ...volRaw];

    const count = TIMEFRAME_BARS[timeframe];
    const startIdx = Math.max(0, bars.length - count);

    return bars.slice(startIdx).map((bar, offset) => {
      const origIdx = startIdx + offset;
      return {
        bar,
        sma20: sma20All[origIdx],
        sma50: sma50All[origIdx],
        vol21: volAll[origIdx],
      };
    });
  }, [bars, timeframe]);

  const latestItem = visibleData[visibleData.length - 1];
  const defaultReadout = React.useMemo<CrosshairReadout | null>(() => {
    if (!latestItem) return null;
    return {
      date: latestItem.bar.date,
      open: latestItem.bar.open,
      high: latestItem.bar.high,
      low: latestItem.bar.low,
      close: latestItem.bar.close,
      volume: latestItem.bar.volume,
      sma20: latestItem.sma20,
      sma50: latestItem.sma50,
      vol21: latestItem.vol21,
    };
  }, [latestItem]);

  const [hoveredReadout, setHoveredReadout] =
    React.useState<CrosshairReadout | null>(null);
  const readout = hoveredReadout ?? defaultReadout;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || visibleData.length === 0) return;

    const isDark = theme === 'dark';
    const bgColor = isDark ? '#111827' : '#FFFFFF';
    const textColor = isDark ? '#94A3B8' : '#475569';
    const gridColor = isDark ? '#1E293B' : '#F1F5F9';
    const borderColor = isDark ? '#334155' : '#E2E8F0';
    const upColor = isDark ? '#10B981' : '#059669';
    const downColor = isDark ? '#EF4444' : '#DC2626';
    const lineBlue = isDark ? '#60A5FA' : '#1D4ED8';

    const chart: IChartApi = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: bgColor },
        textColor,
        fontFamily: 'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor,
        scaleMargins: {
          top: 0.08,
          bottom: showVolatility21 ? 0.3 : 0.22,
        },
      },
      leftPriceScale: {
        visible: showVolatility21,
        borderColor,
        scaleMargins: { top: 0.72, bottom: 0.04 },
      },
      timeScale: {
        borderColor,
        timeVisible: false,
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
    });

    const lookupByDate = new Map(
      visibleData.map((d) => [d.bar.date, d])
    );

    let mainSeries: ISeriesApi<'Candlestick' | 'Area'>;
    if (chartType === 'candlestick') {
      const candleSeries = chart.addSeries(CandlestickSeries, {
        upColor,
        downColor,
        borderUpColor: upColor,
        borderDownColor: downColor,
        wickUpColor: upColor,
        wickDownColor: downColor,
      });
      candleSeries.setData(
        visibleData.map((d) => ({
          time: d.bar.date as Time,
          open: d.bar.open,
          high: d.bar.high,
          low: d.bar.low,
          close: d.bar.close,
        }))
      );
      mainSeries = candleSeries;
    } else {
      const areaSeries = chart.addSeries(AreaSeries, {
        lineColor: lineBlue,
        topColor: isDark
          ? 'rgba(96, 165, 250, 0.28)'
          : 'rgba(29, 78, 216, 0.18)',
        bottomColor: isDark
          ? 'rgba(96, 165, 250, 0.01)'
          : 'rgba(29, 78, 216, 0.01)',
        lineWidth: 2,
      });
      areaSeries.setData(
        visibleData.map((d) => ({
          time: d.bar.date as Time,
          value: d.bar.adjClose,
        }))
      );
      mainSeries = areaSeries;
    }

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: 'volume',
      priceLineVisible: false,
      lastValueVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volumeSeries.setData(
      visibleData.map((d) => ({
        time: d.bar.date as Time,
        value: d.bar.volume,
        color:
          d.bar.close >= d.bar.open
            ? isDark
              ? 'rgba(16, 185, 129, 0.35)'
              : 'rgba(5, 150, 105, 0.3)'
            : isDark
              ? 'rgba(239, 68, 68, 0.35)'
              : 'rgba(220, 38, 38, 0.3)',
      }))
    );

    if (showSma20) {
      const sma20Series = chart.addSeries(LineSeries, {
        color: '#D97706',
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sma20Series.setData(
        visibleData
          .filter((d) => d.sma20 !== null)
          .map((d) => ({
            time: d.bar.date as Time,
            value: d.sma20 as number,
          }))
      );
    }

    if (showSma50) {
      const sma50Series = chart.addSeries(LineSeries, {
        color: isDark ? '#38BDF8' : '#0284C7',
        lineWidth: 2,
        lineStyle: LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      sma50Series.setData(
        visibleData
          .filter((d) => d.sma50 !== null)
          .map((d) => ({
            time: d.bar.date as Time,
            value: d.sma50 as number,
          }))
      );
    }

    if (showVolatility21) {
      const volSeries = chart.addSeries(LineSeries, {
        color: isDark ? '#2DD4BF' : '#0F766E',
        lineWidth: 2,
        lineStyle: LineStyle.Solid,
        priceScaleId: 'left',
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: {
          type: 'custom',
          formatter: (val: number) => `${(val * 100).toFixed(0)}%`,
        },
      });
      volSeries.setData(
        visibleData
          .filter((d) => d.vol21 !== null)
          .map((d) => ({
            time: d.bar.date as Time,
            value: d.vol21 as number,
          }))
      );
    }

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time || typeof param.time !== 'string') {
        setHoveredReadout(null);
        return;
      }
      const match = lookupByDate.get(param.time);
      if (match && param.seriesData.has(mainSeries)) {
        setHoveredReadout({
          date: match.bar.date,
          open: match.bar.open,
          high: match.bar.high,
          low: match.bar.low,
          close: match.bar.close,
          volume: match.bar.volume,
          sma20: match.sma20,
          sma50: match.sma50,
          vol21: match.vol21,
        });
      }
    });

    return () => {
      chart.remove();
    };
  }, [
    visibleData,
    theme,
    chartType,
    showSma20,
    showSma50,
    showVolatility21,
  ]);

  return (
    <div className="w-full min-w-0">
      {readout ? (
        <div
          data-testid="ohlcv-readout"
          className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs tabular-nums"
        >
          <span className="font-mono font-semibold text-foreground">
            {readout.date}
          </span>
          <span>
            O <strong className="font-mono">${formatNumber(readout.open, symbol)}</strong>
          </span>
          <span>
            H <strong className="font-mono">${formatNumber(readout.high, symbol)}</strong>
          </span>
          <span>
            L <strong className="font-mono">${formatNumber(readout.low, symbol)}</strong>
          </span>
          <span>
            C <strong className="font-mono">${formatNumber(readout.close, symbol)}</strong>
          </span>
          <span>
            Vol <strong className="font-mono">{formatVolume(readout.volume)}</strong>
          </span>
          {showSma20 && readout.sma20 !== null ? (
            <span className="text-amber-600 dark:text-amber-400">
              SMA20 <strong className="font-mono">${formatNumber(readout.sma20, symbol)}</strong>
            </span>
          ) : null}
          {showSma50 && readout.sma50 !== null ? (
            <span className="text-sky-600 dark:text-sky-400">
              SMA50 <strong className="font-mono">${formatNumber(readout.sma50, symbol)}</strong>
            </span>
          ) : null}
          {showVolatility21 && readout.vol21 !== null ? (
            <span className="text-warning">
              21D Vol <strong className="font-mono">{(readout.vol21 * 100).toFixed(1)}%</strong>
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        ref={containerRef}
        data-testid="tradingview-chart-container"
        className="h-[340px] w-full min-w-0 overflow-hidden rounded-md border border-border sm:h-[420px]"
      />
    </div>
  );
}
