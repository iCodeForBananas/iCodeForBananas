// Larry Williams smash day reversal
// A smash day is a bar that closes below the prior bar's low (optionally below
// the lowest low of the last few bars), near the bottom of its own range: the
// sellers look in control. If a later close, within a few bars, clears the
// smash bar's high, the selling failed and price tends to snap back. Buy that
// close. Sell on the first profitable close (Williams' bailout) if enabled,
// on a close back under the smash bar's low, or after max bars. The outside
// day variant also requires the smash bar to engulf the prior bar's range.
// Long only, optionally only above the 200 SMA. Idea from Larry Williams,
// "Long-Term Secrets to Short-Term Trading"; S&P long results via Rogue Quant.

import { StrategyDefinition, StrategyHandler, StrategyParameter, OHLCBar } from './types';

const parameters: StrategyParameter[] = [
  {
    key: 'lookback',
    name: 'Smash Lookback',
    description: 'Smash bar closes below the lowest low of this many prior bars (default: 1)',
    type: 'number',
    default: 1,
    min: 1,
    max: 10,
    step: 1,
  },
  {
    key: 'maxIbs',
    name: 'Max Close Location',
    description: 'Smash bar must close in the bottom part of its range: (close - low) / (high - low) at most this (default: 0.3)',
    type: 'number',
    default: 0.3,
    min: 0.1,
    max: 1,
    step: 0.1,
  },
  {
    key: 'window',
    name: 'Confirm Window',
    description: 'Bars after the smash bar in which a close above its high can trigger the buy (default: 2)',
    type: 'number',
    default: 2,
    min: 1,
    max: 5,
    step: 1,
  },
  {
    key: 'outsideOnly',
    name: 'Outside Day Only',
    description: 'Smash bar must also make a higher high and lower low than the prior bar',
    type: 'boolean',
    default: false,
  },
  {
    key: 'bailout',
    name: 'Bailout Exit',
    description: 'Sell on the first close above the entry close',
    type: 'boolean',
    default: true,
  },
  {
    key: 'maxBars',
    name: 'Max Bars Held',
    description: 'Sell after this many bars in the trade (default: 6)',
    type: 'number',
    default: 6,
    min: 2,
    max: 20,
    step: 2,
  },
  {
    key: 'trendFilter',
    name: 'Trend Filter (200 SMA)',
    description: 'Only buy when price is above the 200 SMA (needs 200 bars of history)',
    type: 'boolean',
    default: false,
  },
];

function isSmash(series: OHLCBar[], i: number, lookback: number, maxIbs: number, outsideOnly: boolean): boolean {
  if (i < lookback) return false;
  const bar = series[i];
  let lowest = Infinity;
  for (let k = i - lookback; k < i; k++) lowest = Math.min(lowest, series[k].low);
  if (!(bar.close < lowest)) return false;
  const range = bar.high - bar.low;
  if (!(range > 0) || (bar.close - bar.low) / range > maxIbs) return false;
  if (outsideOnly) {
    const prev = series[i - 1];
    if (!(bar.high > prev.high && bar.low < prev.low)) return false;
  }
  return true;
}

// The most recent smash bar within `window` bars before i, or -1.
function recentSmash(series: OHLCBar[], i: number, lookback: number, maxIbs: number, window: number, outsideOnly: boolean): number {
  for (let s = i - 1; s >= Math.max(0, i - window); s--) {
    if (isSmash(series, s, lookback, maxIbs, outsideOnly)) return s;
  }
  return -1;
}

const handler: StrategyHandler = ({ current, series, index, params, position }) => {
  const lookback = (params.lookback as number) || 1;
  const maxIbs = (params.maxIbs as number) ?? 0.3;
  const window = (params.window as number) || 2;
  const outsideOnly = (params.outsideOnly as boolean) ?? false;
  const bailout = (params.bailout as boolean) ?? true;
  const maxBars = (params.maxBars as number) || 6;
  const trendFilter = (params.trendFilter as boolean) ?? false;

  if (index < lookback + 1) return { action: 'hold', reason: 'Warming up' };

  // An entry bar: the first close above a recent smash bar's high.
  const entryAt = (i: number): number => {
    const s = recentSmash(series, i, lookback, maxIbs, window, outsideOnly);
    if (s < 0) return -1;
    const trigger = series[s].high;
    if (!(series[i].close > trigger)) return -1;
    for (let k = s + 1; k < i; k++) if (series[k].close > trigger) return -1;
    return s;
  };

  if (position === 'long') {
    let entry = -1;
    let smash = -1;
    for (let i = index - 1; i >= Math.max(1, index - maxBars); i--) {
      const s = entryAt(i);
      if (s >= 0) {
        entry = i;
        smash = s;
        break;
      }
    }
    if (entry < 0) return { action: 'sell', reason: `Held ${maxBars} bars` };
    const held = index - entry;
    if (bailout && current.close > series[entry].close) {
      return { action: 'sell', reason: `Bailout: close ${current.close.toFixed(2)} above entry ${series[entry].close.toFixed(2)}` };
    }
    if (current.close < series[smash].low) {
      return { action: 'sell', reason: `Close ${current.close.toFixed(2)} below smash low ${series[smash].low.toFixed(2)}` };
    }
    if (held >= maxBars) return { action: 'sell', reason: `Held ${maxBars} bars` };
    return { action: 'hold', reason: '' };
  }

  const s = entryAt(index);
  if (s < 0) return { action: 'hold', reason: '' };
  const aboveTrend = !trendFilter || (current.sma200 != null && current.close > current.sma200);
  if (!aboveTrend) return { action: 'hold', reason: '' };
  return {
    action: 'buy',
    reason: `Close ${current.close.toFixed(2)} cleared smash bar high ${series[s].high.toFixed(2)} (${index - s} bars after)`,
  };
};

const strategy: StrategyDefinition = {
  id: 'smash-day',
  name: 'Smash Day Reversal',
  description: 'Larry Williams smash day: after a bar closes below the prior low near the bottom of its range, buy a close back above that bar\'s high; sell on the first profitable close, a close under the smash low, or after max bars. Long only.',
  handler,
  parameters,
};

export default strategy;
