'use client';

import * as React from 'react';
import type { MultiTickerPriceFrame, OhlcvBar } from '@/lib/db/types';

export type PyodideWorkerStatus =
  | 'idle'
  | 'loading_runtime'
  | 'loading_packages'
  | 'ready'
  | 'running'
  | 'error';

export interface PythonResultTable {
  columns: string[];
  rows: Array<Array<string | number | boolean | null>>;
  totalRows: number;
}

export interface PythonRunResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  resultText: string;
  table: PythonResultTable | null;
  durationMs: number;
}

export function usePyodide(
  symbol: string,
  bars: OhlcvBar[],
  multiTickerPrices: MultiTickerPriceFrame
) {
  const workerRef = React.useRef<Worker | null>(null);
  const requestCounterRef = React.useRef(0);
  const [status, setStatus] =
    React.useState<PyodideWorkerStatus>('loading_runtime');
  const [statusMessage, setStatusMessage] = React.useState<string>(
    'Initializing WebAssembly Python...'
  );
  const [loadedSymbol, setLoadedSymbol] = React.useState<string | null>(null);
  const [dataVersion, setDataVersion] = React.useState<number>(0);
  const [lastResult, setLastResult] = React.useState<PythonRunResult | null>(
    null
  );

  React.useEffect(() => {
    const worker = new Worker('/workers/pyodide-worker.js', {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data as Record<string, unknown>;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'STATUS') {
        const nextStatus = msg.status as PyodideWorkerStatus;
        setStatus(nextStatus);
        if (typeof msg.message === 'string') {
          setStatusMessage(msg.message);
        }
      } else if (msg.type === 'DATA_LOADED') {
        if (typeof msg.symbol === 'string') {
          setLoadedSymbol(msg.symbol);
          setDataVersion((v) => v + 1);
        }
      } else if (msg.type === 'RUN_RESULT') {
        setLastResult({
          ok: Boolean(msg.ok),
          stdout: String(msg.stdout ?? ''),
          stderr: String(msg.stderr ?? ''),
          resultText: String(msg.resultText ?? ''),
          table: (msg.table as PythonResultTable | null) ?? null,
          durationMs: Number(msg.durationMs ?? 0),
        });
      }
    };

    worker.onerror = (err) => {
      setStatus('error');
      setStatusMessage(err.message || 'Pyodide Web Worker failed to start.');
    };

    worker.postMessage({ type: 'INIT' });

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const worker = workerRef.current;
    if (!worker || bars.length === 0) return;

    worker.postMessage({
      type: 'LOAD_DATA',
      symbol,
      ohlcvRows: bars.map((b) => ({
        date: b.date,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        adj_close: b.adjClose,
        volume: b.volume,
      })),
      multiTickerPrices,
    });
  }, [symbol, bars, multiTickerPrices]);

  const clearResult = React.useCallback(() => {
    setLastResult(null);
  }, []);

  const runCode = React.useCallback((code: string) => {
    const worker = workerRef.current;
    if (!worker) return;
    requestCounterRef.current += 1;
    worker.postMessage({
      type: 'RUN_CODE',
      requestId: requestCounterRef.current,
      code,
    });
  }, []);

  return {
    status,
    statusMessage,
    loadedSymbol,
    dataVersion,
    isReady: status === 'ready',
    isRunning: status === 'running',
    lastResult,
    clearResult,
    runCode,
  };
}
