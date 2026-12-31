// Williams %R reversal
// Buy when Williams %R over the lookback falls to the oversold level (a close
// near the bottom of the recent range). Sell on a close above the prior bar's
// high, when %R climbs back above the exit level, or after max bars. Long
// only, optionally only above the 200 SMA. Idea from Quantified Strategies'
// Williams %R tests on SPY (lookback 2 to 20, buy below -90, exit above the
// prior high) and Larry Williams' original indicator.

import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';

const parameters: StrategyParameter[] = [
  {
    key: 'lookback',
    name: 'Lookback',
    description: 'Bars in the %R high/low range (default: 2)',
    type: 'number',
    default: 2,
    min: 2,
    max: 20,
    step: 1,
  },
  {
    key: 'entryLevel',
    name: 'Entry %R',
    description: 'Buy when %R is at or below this level (default: -90)',
    type: 'number',
    default: -90,
    min: -99,
    max: -70,
    step: 5,
  },
  {
    key: 'exitLevel',
    name: 'Exit %R',
    description: 'Sell when %R is at or above this level (default: -30)',
    type: 'number',
    default: -30,
    min: -50,
    max: 0,
    step: 10,
  },
  {
    key: 'maxBars',
    name: 'Max Bars Held',
    description: 'Sell after this many bars in the trade (default: 10)',
    type: 'number',
    default: 10,
    min: 2,
    max: 30,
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

function williamsR(series: { high: number; low: number; close: number }[], index: number, lookback: number): number | null {
  let hi = -Infinity;
  let lo = Infinity;
  for (let i = index - lookback + 1; i <= index; i++) {
    if (series[i].high > hi) hi = series[i].high;
    if (series[i].low < lo) lo = series[i].low;
  }
  if (!(hi > lo)) return null;
  return ((hi - series[index].close) / (hi - lo)) * -100;
}

const handler: StrategyHandler = ({ current, series, index, params, position }) => {
  const lookback = (params.lookback as number) || 2;
  const entryLevel = (params.entryLevel as number) ?? -90;
  const exitLevel = (params.exitLevel as number) ?? -30;
  const maxBars = (params.maxBars as number) || 10;
  const trendFilter = (params.trendFilter as boolean) ?? false;

  if (index < lookback) return { action: 'hold', reason: 'Warming up' };
  const wr = williamsR(series, index, lookback);
  if (wr == null) return { action: 'hold', reason: '' };

  if (position === 'long') {
    if (current.close > series[index - 1].high) {
      return { action: 'sell', reason: `Close ${current.close.toFixed(2)} above prior high ${series[index - 1].high.toFixed(2)}` };
    }
    if (wr >= exitLevel) return { action: 'sell', reason: `%R ${wr.toFixed(1)} at or above ${exitLevel}` };
    // Count bars since the entry signal: walk back while still long-eligible.
    let held = 0;
    for (let i = index - 1; i >= Math.max(lookback, index - maxBars); i--) {
      held++;
      const w = williamsR(series, i, lookback);
      if (w != null && w <= entryLevel) break;
    }
    if (held >= maxBars) return { action: 'sell', reason: `Held ${maxBars} bars` };
    return { action: 'hold', reason: '' };
  }

  if (wr > entryLevel) return { action: 'hold', reason: '' };
  const aboveTrend = !trendFilter || (current.sma200 != null && current.close > current.sma200);
  if (!aboveTrend) return { action: 'hold', reason: '' };
  return { action: 'buy', reason: `Williams %R(${lookback}) ${wr.toFixed(1)} at or below ${entryLevel}` };
};

const strategy: StrategyDefinition = {
  id: 'williams-r',
  name: 'Williams %R Reversal',
  description: 'Buy when Williams %R is oversold (optionally above the 200 SMA), sell on a close above the prior high, %R above the exit level, or after max bars. Long only.',
  handler,
  parameters,
};

export default strategy;
