// Pure helpers for scripts/backtest.ts, the command-line backtest the daily
// trading agent runs: the settings that match live trading, CSV parsing, a
// parameter sweep and a compact score per run. Tested in agentBacktest.test.ts.

import type { RiskSettings } from "./backtest-engine";
import type { PricePoint } from "@/app/types";
import type { ParameterizedResult, StrategyParameter } from "@/app/strategies/types";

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

export type Score = ReturnType<typeof scoreResult>;

/**
 * The bar any deployment has to clear (trading/AGENT.md): why `s` falls
 * short of it, or [] when it passes. Long-only runs must also beat buying
 * and holding over the out-of-sample stretch.
 */
export function barFailures(s: Score, longOnly: boolean): string[] {
  const out: string[] = [];
  if (s.trades < 30) out.push(`${s.trades} trades, under 30`);
  if (!(s.inSamplePct > 0)) out.push(`in-sample ${s.inSamplePct}%`);
  if (!(s.outOfSamplePct !== null && s.outOfSamplePct > 0)) out.push(`out-of-sample ${s.outOfSamplePct}%`);
  if (longOnly && s.outOfSamplePct !== null && s.outOfSampleBuyHoldPct !== null && s.outOfSamplePct <= s.outOfSampleBuyHoldPct)
    out.push(`out-of-sample ${s.outOfSamplePct}% doesn't beat buy and hold ${s.outOfSampleBuyHoldPct}%`);
  if (!(s.profitFactor !== null && s.profitFactor >= 1.2)) out.push(`profit factor ${s.profitFactor}`);
  if (!(s.maxDrawdownPct !== null && s.maxDrawdownPct <= 30)) out.push(`max drawdown ${s.maxDrawdownPct}%`);
  return out;
}

const snap = (v: number, step: number | undefined, min: number) => {
  if (!step) return Math.round(v * 1000) / 1000;
  const n = Math.round((v - min) / step);
  return Math.round((min + n * step) * 1e6) / 1e6;
};

/**
 * A coarse grid for a search: `points` evenly spread values across each
 * numeric parameter's range (snapped to its step, the default always
 * included), the default for booleans and selects. Values sorted, so
 * neighbours are adjacent.
 */
export function paramGrid(defs: StrategyParameter[], points: number): Record<string, ParamValue[]> {
  const grid: Record<string, ParamValue[]> = {};
  for (const p of defs) {
    if (p.type !== "number" || typeof p.default !== "number") {
      grid[p.key] = [p.default];
      continue;
    }
    const d = p.default;
    const min = p.min ?? Math.max(1, d / 2);
    const max = p.max ?? d * 2;
    const values = new Set<number>([d]);
    if (points > 1 && max > min) for (let i = 0; i < points; i++) values.add(snap(min + ((max - min) * i) / (points - 1), p.step, min));
    grid[p.key] = [...values].sort((a, b) => a - b);
  }
  return grid;
}

/** Grid size: the number of combinations sweepCombinations would make. */
export const gridSize = (grid: Record<string, ParamValue[]>) => Object.values(grid).reduce((n, v) => n * v.length, 1);

/**
 * The combinations one grid step away from `params` in a single parameter,
 * as keys into `byKey`. A setting is robust when most of these also pass:
 * a lone winner among losing neighbours is likely luck.
 */
export function neighbourKeys(params: Record<string, ParamValue>, grid: Record<string, ParamValue[]>): string[] {
  const out: string[] = [];
  for (const [key, values] of Object.entries(grid)) {
    const i = values.indexOf(params[key]);
    if (i < 0) continue;
    for (const j of [i - 1, i + 1]) if (j >= 0 && j < values.length) out.push(comboKey({ ...params, [key]: values[j] }));
  }
  return out;
}

/** A stable key for a parameter combination. */
export const comboKey = (params: Record<string, ParamValue>) =>
  JSON.stringify(Object.keys(params).sort().map((k) => [k, params[k]]));

/** A deterministic shuffle (mulberry32), so a day's search can be repeated. */
export function seededShuffle<T>(items: T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
