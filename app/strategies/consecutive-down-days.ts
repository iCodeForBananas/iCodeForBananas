// Consecutive Down Days (short-term reversal inside an uptrend)
// Buy after N closes in a row each lower than the one before, optionally only
// above the 200 SMA. Sell when the close rises back above its short SMA
// (Connors' 5-day exit). Long only. Idea from Quantpedia's multi-asset pullback
// study and the "3 down days" ETF tests (Connors, Quantified Strategies).

import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';

const parameters: StrategyParameter[] = [
  {
    key: 'downBars',
    name: 'Down Closes',
    description: 'Closes in a row, each below the one before, needed to buy (default: 3)',
    type: 'number',
    default: 3,
    min: 2,
    max: 6,
    step: 1,
  },
  {
    key: 'exitPeriod',
    name: 'Exit SMA Period',
    description: 'Sell when the close is above this SMA of closes (default: 5)',
    type: 'number',
    default: 5,
    min: 2,
    max: 20,
    step: 1,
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
  const downBars = (params.downBars as number) || 3;
  const exitPeriod = (params.exitPeriod as number) || 5;
  const trendFilter = (params.trendFilter as boolean) ?? false;

  if (index < Math.max(downBars, exitPeriod)) return { action: 'hold', reason: 'Warming up' };

  if (position === 'long') {
    let sum = 0;
    for (let i = index - exitPeriod + 1; i <= index; i++) sum += series[i].close;
    const sma = sum / exitPeriod;
    if (current.close > sma) {
      return { action: 'sell', reason: `Close ${current.close.toFixed(2)} above ${exitPeriod}-bar SMA ${sma.toFixed(2)}` };
    }
    return { action: 'hold', reason: '' };
  }

  for (let i = index - downBars + 1; i <= index; i++) {
    if (!(series[i].close < series[i - 1].close)) return { action: 'hold', reason: '' };
  }
  const aboveTrend = !trendFilter || (current.sma200 != null && current.close > current.sma200);
  if (!aboveTrend) return { action: 'hold', reason: '' };
  return { action: 'buy', reason: `${downBars} lower closes in a row above the 200 SMA` };
};

const strategy: StrategyDefinition = {
  id: 'consecutive-down-days',
  name: 'Consecutive Down Days',
  description: 'Buy after N lower closes in a row (optionally above the 200 SMA), sell on a close above the short SMA. Long only.',
  handler,
  parameters,
};

export default strategy;
