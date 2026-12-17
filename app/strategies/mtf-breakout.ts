// Multi-timeframe breakout: break out of the trading timeframe's recent range
// only in the direction of the higher timeframe. Long: last finished day (week
// on daily bars) above its EMA, and the bar closes above the highest high of
// the previous `lookback` bars. Exit on a close below the lowest low of the
// previous `exitLookback` bars, or when the higher-timeframe trend turns.
// Shorts mirror it. See higher-timeframe.ts.

import { higherTimeframeBars, higherTimeframeTrend } from './higher-timeframe';
import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';

const parameters: StrategyParameter[] = [
  { key: 'htfPeriod', name: 'Higher-Timeframe EMA', description: 'Finished days (weeks on daily bars) in the trend EMA (default: 10)', type: 'number', default: 10, min: 3, max: 20, step: 1 },
  { key: 'lookback', name: 'Breakout Bars', description: 'Enter on a close beyond the range of this many previous bars (default: 20)', type: 'number', default: 20, min: 5, max: 60, step: 5 },
  { key: 'exitLookback', name: 'Exit Bars', description: 'Exit on a close beyond the opposite side of this many previous bars (default: 10)', type: 'number', default: 10, min: 3, max: 30, step: 1 },
];

function range(series: { high: number; low: number }[], index: number, bars: number) {
  let hi = -Infinity;
  let lo = Infinity;
  for (let i = Math.max(0, index - bars); i < index; i++) {
    hi = Math.max(hi, series[i].high);
    lo = Math.min(lo, series[i].low);
  }
  return { hi, lo };
}

const handler: StrategyHandler = ({ series, index, current, params, position }) => {
  const htfPeriod = Number(params.htfPeriod ?? 10);
  const lookback = Number(params.lookback ?? 20);
  const exitLookback = Number(params.exitLookback ?? 10);
  if (index < Math.max(lookback, exitLookback)) return { action: 'hold', reason: 'Warming up' };

  const trend = higherTimeframeTrend(series, index, htfPeriod);
  const exitRange = range(series, index, exitLookback);

  if (position === 'long') {
    if (current.close < exitRange.lo) return { action: 'sell', reason: `Close below ${exitLookback}-bar low` };
    if (trend < 0) return { action: 'sell', reason: 'Higher timeframe turned down' };
    return { action: 'hold', reason: '' };
  }
  if (position === 'short') {
    if (current.close > exitRange.hi) return { action: 'buy', reason: `Close above ${exitLookback}-bar high` };
    if (trend > 0) return { action: 'buy', reason: 'Higher timeframe turned up' };
    return { action: 'hold', reason: '' };
  }
  const entryRange = range(series, index, lookback);
  if (trend > 0 && current.close > entryRange.hi) return { action: 'buy', reason: `Uptrend, close above ${lookback}-bar high` };
  if (trend < 0 && current.close < entryRange.lo) return { action: 'sell', reason: `Downtrend, close below ${lookback}-bar low` };
  return { action: 'hold', reason: '' };
};

const strategy: StrategyDefinition = {
  id: 'mtf-breakout',
  name: 'MTF breakout',
  description: 'Range breakout on the trading timeframe, only in the direction of the higher-timeframe trend (last finished day or week vs its EMA).',
  handler,
  parameters,
  minBars: (params, interval) => Math.max(higherTimeframeBars(Number(params.htfPeriod ?? 10), interval), Number(params.lookback ?? 20) + 1),
};

export default strategy;
