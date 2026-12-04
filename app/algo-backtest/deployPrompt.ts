// What a backtest run's settings become in a live deployment: the risk fields
// (every one the run's own value, or unknown), the history window the
// strategy's warmup needs, and the backtest features the runtime doesn't have.
// deployConfig.ts builds the "Deploy strategy" form from these.
//
// The runtime facts below (intervals, bars per session, history limits)
// mirror trading/runtime; the tests check them against it.

import type { StrategyDefinition } from "@/app/strategies/types";
import { positionCapPercent, stopOffPositionPercent, withRiskParams, type SizingSettings } from "@/app/lib/backtest-engine";
import type { Warmup } from "@/app/lib/strategyWarmup";

type ParamValue = number | boolean | string;

/** The settings a run used for one strategy (StrategyRun in backtest.worker.ts). */
export interface RunSettings {
  stopLossPercent: number;
  takeProfitPercent: number;
  enableShorts: boolean;
  positionSizePercent: number;
  commissionBps: number;
  slippageBps: number;
  sizing: SizingSettings;
}

export interface DeployPromptInput {
  strategy: StrategyDefinition;
  /** The result's parameters: the strategy's, plus any stop or target a sweep varied. */
  params: Record<string, ParamValue>;
  /** What the run that produced the result used; null when that wasn't recorded. */
  run: RunSettings | null;
  /** null when the dataset isn't known. */
  symbol: string | null;
  /** The dataset's bar size as the backtester names it: "15m", "1h", "1d". */
  timeframe: string | null;
  backtest: {
    label: string;
    totalPnlPercent: number;
    totalTrades: number;
    winRate: number;
    maxDrawdownPercent: number;
    sharpeRatio: number;
    initialCapital: number;
  };
  /** Computed from the strategy when absent. */
  warmup?: Warmup;
}

// --- The runtime (trading/runtime/config.ts, run.ts, market.ts). ---

/** Dataset timeframe -> the runtime's Interval. */
export const LIVE_INTERVALS: Record<string, string> = { "1m": "1min", "5m": "5min", "15m": "15min", "30m": "30min", "1h": "1h", "1d": "1d" };

/** Regular-session bars (09:30-16:00 ET) a session. Hourly bars count from 09:30, so 15:30 is a half hour: 7. */
export const BARS_PER_SESSION: Record<string, number> = { "1min": 390, "5min": 78, "15min": 26, "30min": 13, "1h": 7, "1d": 1 };

/** Tradier keeps 40 days of intraday timesales and years of daily bars; config.ts enforces both. */
export const maxHistoryDays = (interval: string) => (interval === "1d" ? 3650 : 40);

/** Sessions any window of `days` calendar days holds, at worst: weekends, a holiday a month, today's unfinished session. */
export const guaranteedSessions = (days: number) => Math.max(0, Math.floor((days * 5) / 7) - Math.ceil(days / 30) - 1);

export interface HistoryWindow {
  /** Calendar days that always hold minBars bars, or the most allowed when none do. */
  historyDays: number;
  fits: boolean;
  /** Bars the most history allowed always holds. */
  maxBars: number;
}

/** The fewest calendar days of history that always hold `minBars` bars of `interval`. */
export function historyWindow(interval: string, minBars: number): HistoryWindow {
  const perSession = BARS_PER_SESSION[interval];
  const max = maxHistoryDays(interval);
  const maxBars = guaranteedSessions(max) * perSession;
  for (let days = 1; days <= max; days++) {
    if (guaranteedSessions(days) * perSession >= minBars) return { historyDays: days, fits: true, maxBars };
  }
  return { historyDays: max, fits: false, maxBars };
}

// --- The entry. ---

/** One line of the entry: a literal value, or UNKNOWN with what's missing. */
export interface EntryField {
  key: string;
  /** The literal value, or null when it can't be known. */
  value: string | null;
  /** Only for UNKNOWN: what's missing. */
  unknown?: string;
  /** A trailing comment, for a value whose meaning isn't obvious. */
  note?: string;
}

const num = (n: number) => String(+n.toFixed(4));

/**
 * The runtime's way to write "off" for a percent limit: the limit trips only
 * once the loss reaches 100% of equity, which a cash account can't pass.
 * validateDeployments requires these percents to be > 0 and <= 100.
 */
export const LIMIT_OFF_PCT = 100;

/**
 * drawdownPauseBars for "never trade again", the backtest's pause of 0. The
 * runtime counts the bars since the trip within the history it fetched, which
 * never holds this many, so entries stay paused for good.
 */
export const PAUSE_FOREVER_BARS = 1_000_000;

/** Every risk field a deployment sets, so none comes from the runtime's DEFAULTS. */
export const RISK_KEYS = ["startingEquity", "enableShorts", "positionSizePct", "maxDailyLossPct", "drawdownLimitPct", "drawdownPauseBars"] as const;

/** The run's risk settings as entry fields, each the run's own value or UNKNOWN. */
export function riskFields(run: RunSettings, initialCapital: number): EntryField[] {
  const sz = run.sizing;
  const fields: EntryField[] = [
    { key: "startingEquity", value: num(initialCapital) },
    { key: "enableShorts", value: String(run.enableShorts) },
  ];

  // What the engine put in each trade (openPosition in backtest-engine.ts).
  if (!sz.useStopLoss) {
    fields.push({ key: "positionSizePct", value: num(stopOffPositionPercent(sz, run.positionSizePercent)) });
  } else if (sz.mode === "fixed") {
    fields.push({ key: "positionSizePct", value: num(Math.min(run.positionSizePercent, positionCapPercent(sz))) });
  } else {
    fields.push({
      key: "positionSizePct",
      value: null,
      unknown: `the run sized each trade by risk (${num(sz.riskPercent)}% of equity per stop distance, at most ${num(positionCapPercent(sz))}% of equity), not a fixed %`,
    });
  }

  // The backtest has no daily loss limit.
  fields.push({ key: "maxDailyLossPct", value: String(LIMIT_OFF_PCT), note: "off: the backtest had no daily loss limit" });

  if (sz.maxDrawdownPercent > 0 && sz.maxDrawdownPercent < LIMIT_OFF_PCT) {
    fields.push({ key: "drawdownLimitPct", value: num(sz.maxDrawdownPercent) });
    fields.push(
      sz.drawdownPauseBars > 0
        ? { key: "drawdownPauseBars", value: String(sz.drawdownPauseBars) }
        : { key: "drawdownPauseBars", value: String(PAUSE_FOREVER_BARS), note: "never trade again, like the backtest's pause of 0 (in the runtime 0 would resume on the next bar)" },
    );
  } else {
    fields.push({ key: "drawdownLimitPct", value: String(LIMIT_OFF_PCT), note: "off: the backtest had no drawdown limit" });
    fields.push({ key: "drawdownPauseBars", value: "0", note: "unused: the drawdown limit is off" });
  }
  return fields;
}

/** Backtest features this run used that the runtime doesn't have, one fact each. */
export function runtimeLacks(run: RunSettings, params: Record<string, ParamValue>): string[] {
  const risk = withRiskParams({ stopLossPercent: run.stopLossPercent, takeProfitPercent: run.takeProfitPercent, sizing: run.sizing }, params);
  const sz = risk.sizing!;
  const out: string[] = [];
  if (sz.useStopLoss && sz.atrStopMultiple > 0) out.push(`ATR stop loss, ${num(sz.atrStopMultiple)} × ATR 14`);
  else if (sz.useStopLoss && risk.stopLossPercent > 0) out.push(`Stop loss ${num(risk.stopLossPercent)}%`);
  if (sz.useTakeProfit && risk.takeProfitPercent > 0) out.push(`Take profit ${num(risk.takeProfitPercent)}%`);
  const trailing = Number(params.trailingStopEmaPeriod ?? 0) || 0;
  if (trailing > 0) out.push(`Trailing EMA ${trailing} stop`);
  if (sz.allowReversal) out.push("Reversal on an opposite signal");
  if (sz.wholeShares === false) out.push("Fractional shares (the runtime buys whole shares)");
  return out;
}
