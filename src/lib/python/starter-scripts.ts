export interface PythonStarterScript {
  id: 'rolling-volatility' | 'correlation-matrix' | 'ma-backtest';
  title: string;
  explorerSummary: string;
  analystSummary: string;
  code: string;
}

export const PYTHON_STARTER_SCRIPTS: readonly PythonStarterScript[] = [
  {
    id: 'rolling-volatility',
    title: 'Rolling Volatility',
    explorerSummary:
      'Measure how calm or turbulent daily price swings have been over 21-day and 63-day rolling windows.',
    analystSummary:
      'Compute daily log returns, 21D & 63D annualized realized volatility (√252 scaling), and inspect recent tail regimes.',
    code: `# 1. Rolling Annualized Volatility Analysis
work = df.copy()
work['log_ret'] = np.log(work['adj_close'] / work['adj_close'].shift(1))
work['vol_21d'] = work['log_ret'].rolling(21).std() * np.sqrt(252)
work['vol_63d'] = work['log_ret'].rolling(63).std() * np.sqrt(252)

latest = work.dropna().iloc[-1]
print(f"Ticker: {SYMBOL} | Observations: {len(work)} trading days")
print(f"Latest Close: \${latest['adj_close']:.2f}")
print(f"Current 21D Annualized Vol: {latest['vol_21d']*100:.2f}%")
print(f"Current 63D Annualized Vol: {latest['vol_63d']*100:.2f}%")
print(f"5Y Mean 21D Vol: {work['vol_21d'].mean()*100:.2f}% | Peak 21D Vol: {work['vol_21d'].max()*100:.2f}%")

result_df = work[['date', 'adj_close', 'log_ret', 'vol_21d', 'vol_63d']].dropna().tail(12).copy()
result_df['log_ret_pct'] = (result_df['log_ret'] * 100).round(3)
result_df['vol_21d_pct'] = (result_df['vol_21d'] * 100).round(2)
result_df['vol_63d_pct'] = (result_df['vol_63d'] * 100).round(2)
result_df = result_df[['date', 'adj_close', 'log_ret_pct', 'vol_21d_pct', 'vol_63d_pct']]
`,
  },
  {
    id: 'correlation-matrix',
    title: 'Correlation Matrix',
    explorerSummary:
      'See which stocks move together and which assets (like Treasury bonds or gold) diversify risk.',
    analystSummary:
      'Compute Pearson correlation matrix across aligned 5-year daily log returns from prices_df to quantify cross-asset diversification.',
    code: `# 2. Cross-Asset Log-Return Correlation Matrix
selected = [c for c in ['SPY', 'QQQ', 'NVDA', 'AAPL', 'MSFT', 'TLT', 'GLD', 'BTC-USD'] if c in prices_df.columns]
if SYMBOL not in selected and SYMBOL in prices_df.columns:
    selected.append(SYMBOL)

log_rets = np.log(prices_df[selected] / prices_df[selected].shift(1)).dropna()
corr = log_rets.corr().round(3)

if SYMBOL in corr.columns:
    peers = corr[SYMBOL].drop(labels=[SYMBOL]).sort_values(ascending=False)
    print(f"5Y Daily Log-Return Correlations vs {SYMBOL} (N={len(log_rets)}):")
    for sym, val in peers.items():
        print(f"  {sym:<8s}: {val:+.3f}")

result_df = corr
`,
  },
  {
    id: 'ma-backtest',
    title: 'Moving Average Backtest',
    explorerSummary:
      'Test a simple rule: stay invested only when the 20-day trend is above the 50-day trend, and compare against Buy & Hold.',
    analystSummary:
      'Backtest a causal 20D/50D SMA crossover with a 1-day signal lag (zero lookahead bias) and compare CAGR, Sharpe, and Max Drawdown.',
    code: `# 3. 20D / 50D SMA Crossover Backtest (Zero Lookahead Bias)
bt = df.copy()
bt['ret'] = bt['adj_close'].pct_change().fillna(0.0)
bt['sma20'] = bt['adj_close'].rolling(20).mean()
bt['sma50'] = bt['adj_close'].rolling(50).mean()

# Shift signal by 1 day so today's return only uses yesterday's known crossover
bt['signal'] = (bt['sma20'] > bt['sma50']).astype(int).shift(1).fillna(0)
bt['strat_ret'] = bt['signal'] * bt['ret']

def perf_stats(r_series):
    wealth = (1.0 + r_series).cumprod()
    n = max(len(r_series) - 1, 1)
    cagr = wealth.iloc[-1] ** (252.0 / n) - 1.0
    vol = r_series.std() * np.sqrt(252.0)
    sharpe = (r_series.mean() * 252.0) / vol if vol > 0 else 0.0
    max_dd = (wealth / wealth.cummax() - 1.0).min()
    return cagr, vol, sharpe, max_dd

bh = perf_stats(bt['ret'])
st = perf_stats(bt['strat_ret'])

print(f"Backtest Ticker: {SYMBOL} | Days in Market: {int(bt['signal'].sum())}/{len(bt)}")
print(f"Buy & Hold  -> CAGR: {bh[0]*100:+.2f}% | Vol: {bh[1]*100:.2f}% | Sharpe: {bh[2]:.2f} | MaxDD: {bh[3]*100:.2f}%")
print(f"SMA 20/50   -> CAGR: {st[0]*100:+.2f}% | Vol: {st[1]*100:.2f}% | Sharpe: {st[2]:.2f} | MaxDD: {st[3]*100:.2f}%")

result_df = pd.DataFrame([
    {'Strategy': f'{SYMBOL} Buy & Hold', 'CAGR_%': round(bh[0]*100, 2), 'Vol_%': round(bh[1]*100, 2), 'Sharpe': round(bh[2], 2), 'MaxDD_%': round(bh[3]*100, 2)},
    {'Strategy': f'{SYMBOL} SMA 20/50', 'CAGR_%': round(st[0]*100, 2), 'Vol_%': round(st[1]*100, 2), 'Sharpe': round(st[2], 2), 'MaxDD_%': round(st[3]*100, 2)},
])
`,
  },
];
