// Higher-timeframe context for multi-timeframe strategies, computed from the
// strategy's own bars so it runs the same in the backtester and the live
// dispatcher (which fetches one interval). Intraday bars roll up into US/Eastern
// days; daily bars roll up into weeks. A bar only sees periods that finished
// before it, so nothing looks ahead.
//
// Computed once per series and cached: a strategy is called bar by bar on the
// same array.

import type { OHLCBar } from './types';

const etDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Monday-based week number since the epoch: daily bars' rollup. */
const weekOf = (t: number) => Math.floor((t / 86_400_000 + 3) / 7);

/** True when bars are closer together than a day: they roll up into days, else weeks. */
export function isIntraday(series: { time: number }[]): boolean {
  if (series.length < 3) return true;
  const gaps: number[] = [];
  for (let i = 1; i < Math.min(series.length, 50); i++) gaps.push(series[i].time - series[i - 1].time);
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] < 20 * 3_600_000;
}

/** Each bar's higher-timeframe period, as a comparable key. */
export function periodKeys(series: { time: number }[]): (string | number)[] {
  return isIntraday(series) ? series.map((b) => etDay.format(b.time)) : series.map((b) => weekOf(b.time));
}

const cache = new WeakMap<object, Map<string, Float64Array>>();

/**
 * For each bar: the EMA of the last `period` finished higher-timeframe closes
 * (NaN until there are `period` of them), and in `closes` the latest finished
 * period's close.
 */
export function higherTimeframeEma(series: OHLCBar[], period: number): { ema: Float64Array; closes: Float64Array } {
  let bySeries = cache.get(series);
  if (!bySeries) cache.set(series, (bySeries = new Map()));
  const key = `ema${period}`;
  const hit = bySeries.get(key);
  const hitCloses = bySeries.get('closes');
  if (hit && hitCloses) return { ema: hit, closes: hitCloses };

  const keys = periodKeys(series);
  const ema = new Float64Array(series.length).fill(NaN);
  const closes = new Float64Array(series.length).fill(NaN);
  const k = 2 / (period + 1);
  let finished = 0;
  let value = NaN;
  let sum = 0;
  let lastClose = NaN;
  for (let i = 0; i < series.length; i++) {
    if (i > 0 && keys[i] !== keys[i - 1]) {
      // Bar i - 1 closed a period.
      const c = series[i - 1].close;
      finished++;
      lastClose = c;
      if (finished < period) sum += c;
      else if (finished === period) value = (sum + c) / period;
      else value = c * k + value * (1 - k);
    }
    ema[i] = value;
    closes[i] = lastClose;
  }
  bySeries.set(key, ema);
  bySeries.set('closes', closes);
  return { ema, closes };
}

/** +1 when the last finished higher-timeframe close is above its EMA, -1 below, 0 not yet known. */
export function higherTimeframeTrend(series: OHLCBar[], index: number, period: number): -1 | 0 | 1 {
  const { ema, closes } = higherTimeframeEma(series, period);
  const e = ema[index];
  const c = closes[index];
  if (!(e > 0) || !(c > 0)) return 0;
  return c > e ? 1 : c < e ? -1 : 0;
}

/** Wilder RSI of closes, cached per series and period; NaN until warm. */
export function rsiSeries(series: OHLCBar[], period: number): Float64Array {
  let bySeries = cache.get(series);
  if (!bySeries) cache.set(series, (bySeries = new Map()));
  const key = `rsi${period}`;
  const hit = bySeries.get(key);
  if (hit) return hit;
  const out = new Float64Array(series.length).fill(NaN);
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < series.length; i++) {
    const d = series[i].close - series[i - 1].close;
    const g = Math.max(d, 0);
    const l = Math.max(-d, 0);
    if (i <= period) {
      gain += g / period;
      loss += l / period;
    } else {
      gain = (gain * (period - 1) + g) / period;
      loss = (loss * (period - 1) + l) / period;
    }
    if (i >= period) out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  bySeries.set(key, out);
  return out;
}

/** Regular-session bars a day at each live interval (BARS_PER_SESSION in deployPrompt.ts). */
const BARS_PER_DAY: Record<string, number> = { '5min': 78, '15min': 26, '30min': 13, '1h': 7, '1d': 1 };

/**
 * Bars a live deployment needs for `periods` finished higher-timeframe periods
 * plus the one in progress: days of intraday bars, weeks (5 sessions) of daily.
 */
export function higherTimeframeBars(periods: number, interval: string): number {
  const perPeriod = interval === '1d' ? 5 : (BARS_PER_DAY[interval] ?? 78);
  return (periods + 2) * perPeriod;
}
