// Pure helpers for scripts/backtest.ts, the command-line backtest the daily
// trading agent runs: the settings that match live trading, CSV parsing, a
// parameter sweep and a compact score per run. Tested in agentBacktest.test.ts.

import type { RiskSettings } from "./backtest-engine";
import type { PricePoint } from "@/app/types";
import type { ParameterizedResult } from "@/app/strategies/types";

type ParamValue = number | boolean | string;

/** Live intervals (trading/runtime/app-deployments.ts) to the bundled datasets' timeframes. */
export const TIMEFRAME_FOR_INTERVAL: Record<string, string> = { "5min": "5m", "15min": "15m", "30min": "30m", "1h": "1h", "1d": "1d" };

export const MAX_SWEEP = 2000;

/**
 * How the dispatcher trades a deployment the agent makes (DEFAULTS in
 * trading/runtime/config.ts): 100% of equity per position, whole shares, exits
 * on the strategy's own signals, a 25% drawdown pause of 20 bars. 2 bps of
 * slippage a fill stands in for the sandbox's fills.
 */
export const LIVE_SIZING: RiskSettings = {
  stopLossPercent: 0,
  takeProfitPercent: 0,
  positionSizePercent: 100,
  commissionBps: 0,
  slippageBps: 2,
  sizing: {
    mode: "fixed",
    useStopLoss: false,
    useTakeProfit: false,
    riskPercent: 1,
    maxPositionPercent: 100,
    atrStopMultiple: 0,
    gapShockPercent: 20,
    maxGapLossPercent: 0,
    maxDrawdownPercent: 25,
    drawdownPauseBars: 20,
    stopLossRange: null,
    takeProfitRange: null,
    wholeShares: true,
  },
};

/** Date,Open,High,Low,Close[,Volume] rows, oldest first; bad rows skipped. */
export function parseCsv(text: string): PricePoint[] {
  const out: PricePoint[] = [];
  for (const line of text.split(/\r?\n/).slice(1)) {
    const v = line.split(",");
    if (v.length < 5) continue;
    const time = new Date(v[0]).getTime();
    const [open, high, low, close] = v.slice(1, 5).map(Number);
    if (Number.isNaN(time) || !(open > 0 && high > 0 && low > 0 && close > 0)) continue;
    const volume = v.length > 5 ? Number(v[5]) : NaN;
    out.push(volume >= 0 ? { time, open, high, low, close, volume } : { time, open, high, low, close });
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Every combination of the swept values on top of `fixed`. */
export function sweepCombinations(fixed: Record<string, ParamValue>, sweep: Record<string, ParamValue[]>): Record<string, ParamValue>[] {
  let combos: Record<string, ParamValue>[] = [{ ...fixed }];
  for (const [key, values] of Object.entries(sweep)) {
    if (!Array.isArray(values) || values.length === 0) throw new Error(`--sweep ${key} needs a list of values`);
    combos = combos.flatMap((c) => values.map((v) => ({ ...c, [key]: v })));
    if (combos.length > MAX_SWEEP) throw new Error(`The sweep has more than ${MAX_SWEEP} combinations; narrow it.`);
  }
  return combos;
}

const r2 = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);

/** What the agent ranks and judges a run by. */
export function scoreResult(r: ParameterizedResult) {
  return {
    params: r.params,
    inSamplePct: r2(r.inSamplePnlPercent) ?? -Infinity,
    outOfSamplePct: r2(r.outOfSamplePnlPercent),
    outOfSampleBuyHoldPct: r2(r.outOfSampleBuyAndHoldPercent),
    totalPct: r2(r.totalPnlPercent),
    buyHoldPct: r2(r.buyAndHoldPnlPercent),
    trades: r.totalTrades,
    winRatePct: r2(r.winRate),
    profitFactor: r2(r.profitFactor),
    maxDrawdownPct: r2(r.maxDrawdownPercent),
    sharpe: r2(r.sharpeRatio),
    holdoutStart: r.holdoutStartTime ? new Date(r.holdoutStartTime).toISOString() : null,
  };
}
