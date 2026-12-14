let pyodide = null;
let initPromise = null;

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';

function postStatus(status, message) {
  self.postMessage({ type: 'STATUS', status, message });
}

async function ensurePyodide() {
  if (pyodide) {
    return pyodide;
  }
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      postStatus('loading_runtime', 'Downloading WebAssembly Python runtime...');
      const pyodideModule = await import(
        /* webpackIgnore: true */
        `${PYODIDE_INDEX_URL}pyodide.mjs`
      );
      const instance = await pyodideModule.loadPyodide({
        indexURL: PYODIDE_INDEX_URL,
      });

      postStatus('loading_packages', 'Loading NumPy & pandas packages...');
      await instance.loadPackage(['numpy', 'pandas']);

      await instance.runPythonAsync(`
import json
import math
import io
import ast
import traceback
from contextlib import redirect_stdout, redirect_stderr
import numpy as np
import pandas as pd

pd.set_option('display.max_columns', 20)
pd.set_option('display.width', 140)

SYMBOL = 'NVDA'
df = pd.DataFrame()
prices_df = pd.DataFrame()
result_df = None

def _marketlab_sanitize_value(v):
    if v is None:
        return None
    if isinstance(v, (np.bool_, bool)):
        return bool(v)
    if isinstance(v, (np.integer, int)):
        return int(v)
    if isinstance(v, (np.floating, float)):
        fv = float(v)
        if math.isnan(fv) or math.isinf(fv):
            return None
        return round(fv, 6)
    if isinstance(v, pd.Timestamp):
        return v.strftime('%Y-%m-%d')
    if pd.isna(v):
        return None
    return str(v)

def _marketlab_df_to_table(frame, max_rows=100):
    if frame is None:
        return None
    if isinstance(frame, pd.Series):
        frame = frame.to_frame()
    if not isinstance(frame, pd.DataFrame):
        return None
    display_frame = frame.head(max_rows).copy()
    if not isinstance(display_frame.index, pd.RangeIndex):
        display_frame = display_frame.reset_index()
    columns = [str(c) for c in display_frame.columns]
    rows = []
    for _, row in display_frame.iterrows():
        rows.append([_marketlab_sanitize_value(row[col]) for col in display_frame.columns])
    return {'columns': columns, 'rows': rows, 'totalRows': int(len(frame))}

def _marketlab_run_user_code(source_code):
    global result_df
    result_df = None
    out_buf = io.StringIO()
    err_buf = io.StringIO()
    result_text = ''
    table_obj = None
    ok = True

    ns = globals()
    try:
        tree = ast.parse(source_code, mode='exec')
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
        with redirect_stdout(out_buf), redirect_stderr(err_buf):
            if tree.body:
                exec(compile(tree, '<marketlab-notebook>', 'exec'), ns, ns)
            if last_expr is not None:
                val = eval(compile(last_expr, '<marketlab-notebook>', 'eval'), ns, ns)
                if val is not None:
                    if isinstance(val, (pd.DataFrame, pd.Series)):
                        table_obj = _marketlab_df_to_table(val)
                        result_text = val.to_string()
                    else:
                        result_text = repr(val)
        if table_obj is None and ns.get('result_df') is not None:
            table_obj = _marketlab_df_to_table(ns.get('result_df'))
    except Exception as exc:
        ok = False
        tb_frames = traceback.extract_tb(exc.__traceback__)
        user_frames = []
        found_user = False
        for frame in tb_frames:
            if frame.filename == '<marketlab-notebook>':
                found_user = True
            if found_user:
                user_frames.append(frame)
        if user_frames:
            lines = ['Traceback (most recent call last):\\n']
            lines.extend(traceback.format_list(user_frames))
            lines.extend(traceback.format_exception_only(type(exc), exc))
            err_buf.write(''.join(lines))
        else:
            err_buf.write(''.join(traceback.format_exception_only(type(exc), exc)))

    return json.dumps({
        'ok': ok,
        'stdout': out_buf.getvalue(),
        'stderr': err_buf.getvalue(),
        'resultText': result_text,
        'table': table_obj,
    })
`);

      pyodide = instance;
      postStatus('ready', 'Python 3.14 (NumPy & pandas) ready');
      return pyodide;
    } catch (err) {
      initPromise = null;
      const msg = err instanceof Error ? err.message : String(err);
      postStatus('error', msg);
      throw err;
    }
  })();

  return initPromise;
}

self.addEventListener('message', async (event) => {
  const payload = event.data;
  if (!payload || typeof payload !== 'object') {
    return;
  }

  try {
    if (payload.type === 'INIT') {
      await ensurePyodide();
      self.postMessage({ type: 'INIT_COMPLETE' });
      return;
    }

    if (payload.type === 'LOAD_DATA') {
      const instance = await ensurePyodide();
      instance.globals.set(
        '_ml_payload_json',
        JSON.stringify({
          symbol: payload.symbol,
          ohlcvRows: payload.ohlcvRows ?? [],
          multiTickerPrices: payload.multiTickerPrices ?? {
            dates: [],
            series: {},
          },
        })
      );

      await instance.runPythonAsync(`
_ml_data = json.loads(_ml_payload_json)
SYMBOL = _ml_data['symbol']
_rows = _ml_data['ohlcvRows']
df = pd.DataFrame(_rows)
if not df.empty:
    df['date'] = pd.to_datetime(df['date'])
    df = df.sort_values('date').reset_index(drop=True)

_multi = _ml_data['multiTickerPrices']
_dates = _multi.get('dates', [])
_series = _multi.get('series', {})
if _dates and _series:
    prices_df = pd.DataFrame(_series, index=pd.to_datetime(_dates))
    prices_df.index.name = 'date'
else:
    prices_df = pd.DataFrame()
del _ml_payload_json, _ml_data, _rows, _multi, _dates, _series
`);

      self.postMessage({
        type: 'DATA_LOADED',
        symbol: payload.symbol,
        rows: Array.isArray(payload.ohlcvRows) ? payload.ohlcvRows.length : 0,
      });
      return;
    }

    if (payload.type === 'RUN_CODE') {
      const instance = await ensurePyodide();
      postStatus('running', 'Executing Python script...');
      const start = performance.now();
      instance.globals.set('_ml_user_code', String(payload.code ?? ''));
      const rawJson = await instance.runPythonAsync(
        '_marketlab_run_user_code(_ml_user_code)'
      );
      const durationMs = Math.round(performance.now() - start);
      const parsed = JSON.parse(String(rawJson));
      postStatus('ready', 'Python 3.14 (NumPy & pandas) ready');

      self.postMessage({
        type: 'RUN_RESULT',
        requestId: payload.requestId,
        ok: parsed.ok,
        stdout: parsed.stdout,
        stderr: parsed.stderr,
        resultText: parsed.resultText,
        table: parsed.table,
        durationMs,
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    postStatus('error', message);
    if (payload.type === 'RUN_CODE') {
      self.postMessage({
        type: 'RUN_RESULT',
        requestId: payload.requestId,
        ok: false,
        stdout: '',
        stderr: message,
        resultText: '',
        table: null,
        durationMs: 0,
      });
    }
  }
});
