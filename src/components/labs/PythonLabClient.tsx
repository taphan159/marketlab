'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Loader2,
  Play,
  RotateCcw,
  Terminal,
  XCircle,
} from 'lucide-react';
import { LabHeader } from '@/components/layout/LabHeader';
import { ModeCallout } from '@/components/layout/ModeCallout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useLearningMode } from '@/contexts/LearningModeContext';
import type {
  AssetMetadata,
  MultiTickerPriceFrame,
  TickerDetailData,
} from '@/lib/db/types';
import {
  PYTHON_STARTER_SCRIPTS,
  usePyodide,
  type PythonStarterScript,
} from '@/lib/python';
import { cn } from '@/lib/utils';

interface PythonLabClientProps {
  initialDetail: TickerDetailData;
  assets: AssetMetadata[];
  multiTickerPrices: MultiTickerPriceFrame;
}

export function PythonLabClient({
  initialDetail,
  assets,
  multiTickerPrices,
}: PythonLabClientProps) {
  const { isAnalyst } = useLearningMode();
  const [detail, setDetail] = React.useState<TickerDetailData>(initialDetail);
  const [switchingTicker, setSwitchingTicker] = React.useState(false);
  const [switchError, setSwitchError] = React.useState<string | null>(null);

  const [activeScriptId, setActiveScriptId] = React.useState<
    PythonStarterScript['id']
  >('rolling-volatility');
  const [code, setCode] = React.useState<string>(
    PYTHON_STARTER_SCRIPTS[0].code
  );
  const codeRef = React.useRef(code);
  React.useEffect(() => {
    codeRef.current = code;
  }, [code]);

  const lastRanVersionRef = React.useRef<number>(0);

  const tradeableAssets = React.useMemo(
    () => assets.filter((a) => a.assetClass !== 'macro'),
    [assets]
  );

  const activeScript = React.useMemo(
    () =>
      PYTHON_STARTER_SCRIPTS.find((s) => s.id === activeScriptId) ??
      PYTHON_STARTER_SCRIPTS[0],
    [activeScriptId]
  );

  const {
    status,
    statusMessage,
    loadedSymbol,
    dataVersion,
    isReady,
    isRunning,
    lastResult,
    clearResult,
    runCode,
  } = usePyodide(detail.asset.symbol, detail.bars, multiTickerPrices);

  // Auto-run active script after initial hydration and after every ticker switch LOAD_DATA completion
  React.useEffect(() => {
    if (
      isReady &&
      dataVersion > lastRanVersionRef.current &&
      loadedSymbol === detail.asset.symbol
    ) {
      lastRanVersionRef.current = dataVersion;
      runCode(codeRef.current);
    }
  }, [isReady, dataVersion, loadedSymbol, detail.asset.symbol, runCode]);

  const handleSelectScript = (script: PythonStarterScript) => {
    setActiveScriptId(script.id);
    setCode(script.code);
    if (isReady) {
      runCode(script.code);
    }
  };

  const handleSymbolChange = React.useCallback(
    async (nextSymbol: string) => {
      setSwitchingTicker(true);
      setSwitchError(null);
      clearResult();
      try {
        const res = await fetch(
          `/api/market/${encodeURIComponent(nextSymbol)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          throw new Error(`Could not load bars for ${nextSymbol}`);
        }
        const nextDetail = (await res.json()) as TickerDetailData;
        setDetail(nextDetail);
        const url = new URL(window.location.href);
        url.searchParams.set('symbol', nextDetail.asset.symbol);
        window.history.replaceState({}, '', url.toString());
      } catch (err) {
        setSwitchError(
          err instanceof Error ? err.message : 'Failed to switch dataset.'
        );
      } finally {
        setSwitchingTicker(false);
      }
    },
    [clearResult]
  );

  const previewRows = React.useMemo(
    () => detail.bars.slice(-5).reverse(),
    [detail.bars]
  );

  const canRun = isReady || status === 'error';

  return (
    <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6">
      <LabHeader
        title="Data Science Sandbox (Python)"
        explorerSubtitle={`Run real Python, NumPy, and pandas code directly in your browser using 5 years of daily ${detail.asset.symbol} data.`}
        analystSubtitle={`Client-side WebAssembly Python (Pyodide) runtime pre-hydrated with ${detail.asset.symbol} 5Y OHLCV DataFrame (df) and aligned multi-asset closes (prices_df).`}
        dataSource={detail.dataSource}
        activeSymbol={detail.asset.symbol}
        assets={tradeableAssets}
        onSymbolChange={handleSymbolChange}
        rightSlot={
          <Badge
            data-testid="pyodide-status-badge"
            variant={
              status === 'error'
                ? 'destructive'
                : isReady
                  ? 'secondary'
                  : 'outline'
            }
            className="gap-1.5 py-1 text-xs"
          >
            {status === 'loading_runtime' ||
            status === 'loading_packages' ||
            isRunning ||
            switchingTicker ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : status === 'error' ? (
              <XCircle className="size-3.5" aria-hidden="true" />
            ) : (
              <CheckCircle2
                className="size-3.5 text-gain-text"
                aria-hidden="true"
              />
            )}
            <span>
              {switchingTicker
                ? `Loading ${detail.asset.symbol}...`
                : statusMessage}
            </span>
          </Badge>
        }
      />

      {switchError ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>{switchError}</AlertDescription>
        </Alert>
      ) : null}

      {/* Starter Script Selector Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Starter Notebooks:
          </span>
          {PYTHON_STARTER_SCRIPTS.map((script) => (
            <Button
              key={script.id}
              type="button"
              size="sm"
              variant={activeScriptId === script.id ? 'default' : 'outline'}
              onClick={() => handleSelectScript(script)}
              data-testid={`starter-script-${script.id}`}
              className="min-h-10 text-xs sm:min-h-9"
            >
              {script.title}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCode(activeScript.code)}
            className="min-h-10 gap-1.5 text-xs sm:min-h-9"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>Reset Script</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canRun || isRunning}
            onClick={() => runCode(code)}
            data-testid="python-run-btn"
            className="min-h-10 gap-1.5 text-xs sm:min-h-9"
          >
            <Play className="size-3.5" aria-hidden="true" />
            <span>{isRunning ? 'Running...' : 'Run Code (⌘↵)'}</span>
          </Button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Code Editor Pane */}
        <Card className="shadow-xs lg:col-span-6 min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">{activeScript.title}</CardTitle>
              <span className="font-mono text-[11px] text-muted-foreground">
                Preloaded: df ({detail.bars.length} rows), prices_df, np, pd
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {isAnalyst
                ? activeScript.analystSummary
                : activeScript.explorerSummary}
            </p>
          </CardHeader>
          <CardContent className="p-0">
            <textarea
              aria-label="Python notebook code editor"
              data-testid="python-code-editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  if (canRun && !isRunning) {
                    runCode(code);
                  }
                }
              }}
              wrap="off"
              spellCheck={false}
              className="block h-[260px] w-full resize-y overflow-auto whitespace-pre bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[380px] sm:text-[13px]"
            />
            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3 py-2 text-xs">
              <span className="font-mono text-[11px] text-muted-foreground">
                SYMBOL = &apos;{detail.asset.symbol}&apos;
              </span>
              <Button
                type="button"
                size="sm"
                disabled={!canRun || isRunning}
                onClick={() => runCode(code)}
                className="min-h-9 gap-1.5 text-xs lg:hidden"
              >
                <Play className="size-3.5" aria-hidden="true" />
                <span>{isRunning ? 'Running...' : 'Run Code'}</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Live Output Console & Table Pane */}
        <Card className="shadow-xs lg:col-span-6 min-w-0 overflow-hidden">
          <CardHeader className="border-b border-border pb-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="size-4 text-primary-text" aria-hidden="true" />
                <CardTitle className="text-base">
                  Execution Output ({detail.asset.symbol})
                </CardTitle>
              </div>
              {lastResult ? (
                <Badge
                  variant={lastResult.ok ? 'secondary' : 'destructive'}
                  className="font-mono text-[11px] tabular-nums"
                >
                  {lastResult.ok ? 'OK' : 'Error'} • {lastResult.durationMs} ms
                </Badge>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="min-w-0 space-y-4 p-4">
            <div
              data-testid="python-output-console"
              className="min-h-[140px] max-h-[260px] overflow-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap"
            >
              {lastResult ? (
                <>
                  {lastResult.stdout ? (
                    <div className="text-foreground">{lastResult.stdout}</div>
                  ) : null}
                  {lastResult.resultText ? (
                    <div className="mt-2 text-primary-text">
                      {lastResult.resultText}
                    </div>
                  ) : null}
                  {lastResult.stderr ? (
                    <div className="mt-2 text-loss-text">
                      {lastResult.stderr}
                    </div>
                  ) : null}
                  {!lastResult.stdout &&
                  !lastResult.resultText &&
                  !lastResult.stderr ? (
                    <span className="text-muted-foreground">
                      Script finished with no console output.
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="text-muted-foreground">
                  {isReady
                    ? `Hydrating ${detail.asset.symbol} DataFrame and running script...`
                    : 'Waiting for Pyodide WebAssembly runtime (NumPy + pandas) to finish initializing...'}
                </span>
              )}
            </div>

            {/* Structured Result DataFrame Table */}
            {lastResult?.table && lastResult.table.columns.length > 0 ? (
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    result_df Preview
                  </span>
                  <span className="font-mono tabular-nums">
                    Showing {lastResult.table.rows.length} of{' '}
                    {lastResult.table.totalRows} rows
                  </span>
                </div>
                <div className="max-h-[260px] w-full overflow-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        {lastResult.table.columns.map((col) => (
                          <TableHead
                            key={col}
                            className="font-mono text-xs whitespace-nowrap"
                          >
                            {col}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody className="font-mono text-xs tabular-nums">
                      {lastResult.table.rows.map((row, rIdx) => (
                        <TableRow key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <TableCell
                              key={cIdx}
                              className={cn(
                                'whitespace-nowrap',
                                cIdx === 0 && 'font-semibold'
                              )}
                            >
                              {cell === null ? 'NaN' : String(cell)}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    Hydrated df Latest 5 Rows ({detail.asset.symbol})
                  </span>
                  <span className="font-mono tabular-nums">
                    {detail.bars.length} rows × 7 cols
                  </span>
                </div>
                <div className="w-full overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="font-mono text-xs">date</TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          open
                        </TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          high
                        </TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          low
                        </TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          close
                        </TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          adj_close
                        </TableHead>
                        <TableHead className="text-right font-mono text-xs">
                          volume
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="font-mono text-xs tabular-nums">
                      {previewRows.map((bar) => (
                        <TableRow key={bar.date}>
                          <TableCell className="font-semibold whitespace-nowrap">
                            {bar.date}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.open.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.high.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.low.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.close.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.adjClose.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right">
                            {bar.volume.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <ModeCallout
          explorerTitle="What Is Happening Inside Your Browser?"
          explorerBody="Normally Python runs on a remote server, but MarketLab uses WebAssembly (Pyodide) to run real NumPy and pandas directly inside a background tab worker on your device. Try changing the 21-day window to 10 or adding a new column to result_df!"
          explorerFormula="Available Variables: df (active ticker OHLCV), prices_df (all tickers), np, pd, SYMBOL"
          analystTitle="In-Browser Pyodide Runtime & Quantitative Backtesting Hygiene"
          analystBody="Notice the Moving Average Backtest applies .shift(1) to the crossover signal before multiplying by daily returns — eliminating lookahead bias. All execution runs off the UI main thread inside a lazy-loaded ES Module Web Worker with pandas 3.0 Copy-on-Write semantics."
          analystLatex="r^{\text{strat}}_t = \mathbb{1}\{\text{SMA}_{20}(t-1) > \text{SMA}_{50}(t-1)\}\cdot r_t, \qquad \rho_{i,j} = \frac{\operatorname{Cov}(r_i, r_j)}{\sigma_i\,\sigma_j}"
        />
      </div>
    </div>
  );
}
