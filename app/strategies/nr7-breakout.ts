// NR7 Narrow Range (volatility contraction, buy the quiet bar)
// Buy at the close when this bar's high-low range is the narrowest of the last
// N bars (Crabel's NR7 is N = 7), optionally only on an inside bar and only
// above the 200 SMA. Sell at the close when it rises above the prior bar's
// high, or after a maximum number of bars. Long only. Idea from Quantified
// Strategies' SPY NR7 test and Toby Crabel's narrow range work.

import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';

const parameters: StrategyParameter[] = [
  {
    key: 'lookback',
    name: 'Range Lookback',
    description: 'Bars, including this one, whose ranges this one must be the narrowest of (default: 7)',
    type: 'number',
    default: 7,
    min: 4,
    max: 12,
    step: 1,
  },
  {
    key: 'maxHold',
    name: 'Max Hold Bars',
    description: 'Sell after this many bars if the exit has not fired (default: 10)',
    type: 'number',
    default: 10,
    min: 2,
    max: 20,
    step: 2,
  },
  {
    key: 'insideBar',
    name: 'Require Inside Bar',
    description: 'Only buy when the bar is also inside the prior bar (NR7 + inside day)',
    type: 'boolean',
    default: false,
  },
  {
    key: 'trendFilter',
    name: 'Trend Filter (200 SMA)',
    description: 'Only buy when price is above the 200 SMA (needs 200 bars of history)',
    type: 'boolean',
    default: false,
  },
];

const handler: StrategyHandler = ({ current, series, index, params, position }) => {
  const lookback = (params.lookback as number) || 7;
  const maxHold = (params.maxHold as number) || 10;
  const insideBar = (params.insideBar as boolean) ?? false;
  const trendFilter = (params.trendFilter as boolean) ?? false;

  if (index < lookback) return { action: 'hold', reason: 'Warming up' };
  const prev = series[index - 1];

  if (position === 'long') {
    if (current.close > prev.high) {
      return { action: 'sell', reason: `Close ${current.close.toFixed(2)} above prior high ${prev.high.toFixed(2)}` };
    }
    // Bars held: walk back to the most recent NR bar that would have bought.
    let held = 0;
    for (let i = index - 1; i >= Math.max(lookback, index - maxHold); i--) {
      held++;
      if (isNarrowest(series, i, lookback)) break;
    }
    if (held >= maxHold) return { action: 'sell', reason: `Held ${maxHold} bars` };
    return { action: 'hold', reason: '' };
  }

  if (!isNarrowest(series, index, lookback)) return { action: 'hold', reason: '' };
  if (insideBar && !(current.high <= prev.high && current.low >= prev.low)) return { action: 'hold', reason: '' };
  if (trendFilter && !(current.sma200 != null && current.close > current.sma200)) return { action: 'hold', reason: '' };
  return { action: 'buy', reason: `Narrowest range of ${lookback} bars` };
};

function isNarrowest(series: { high: number; low: number }[], i: number, lookback: number): boolean {
  const range = series[i].high - series[i].low;
  for (let j = i - lookback + 1; j < i; j++) {
    if (series[j].high - series[j].low <= range) return false;
  }
  return true;
}

const strategy: StrategyDefinition = {
  id: 'nr7-breakout',
  name: 'NR7 Narrow Range',
  description: 'Buy at the close of the narrowest-range bar of the last N, sell on a close above the prior high or after max bars. Long only.',
  handler,
  parameters,
};

export default strategy;
