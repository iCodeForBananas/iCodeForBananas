// Multi-timeframe trend pullback: trade dips in the direction of the higher
// timeframe. The trend comes from the last finished day (for intraday bars) or
// week (for daily bars) against its EMA; entries come from the trading
// timeframe's RSI. Long: higher timeframe up and RSI falls below the entry
// level. Exit when RSI recovers past the exit level, or the higher-timeframe
// trend turns. Shorts mirror it. See higher-timeframe.ts.

import { higherTimeframeBars, higherTimeframeTrend, rsiSeries } from './higher-timeframe';
import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';

const parameters: StrategyParameter[] = [
  { key: 'htfPeriod', name: 'Higher-Timeframe EMA', description: 'Finished days (weeks on daily bars) in the trend EMA (default: 10)', type: 'number', default: 10, min: 3, max: 20, step: 1 },
  { key: 'rsiPeriod', name: 'RSI Period', description: 'Bars in the trading-timeframe RSI (default: 4)', type: 'number', default: 4, min: 2, max: 14, step: 1 },
  { key: 'entryRsi', name: 'Entry RSI', description: 'Buy in an uptrend when RSI falls below this; short in a downtrend above 100 minus this (default: 25)', type: 'number', default: 25, min: 5, max: 40, step: 5 },
  { key: 'exitRsi', name: 'Exit RSI', description: 'Sell a long when RSI rises above this; cover a short below 100 minus this (default: 60)', type: 'number', default: 60, min: 50, max: 90, step: 5 },
];

const handler: StrategyHandler = ({ series, index, params, position }) => {
  const htfPeriod = Number(params.htfPeriod ?? 10);
  const rsiPeriod = Number(params.rsiPeriod ?? 4);
  const entry = Number(params.entryRsi ?? 25);
  const exit = Number(params.exitRsi ?? 60);

  const trend = higherTimeframeTrend(series, index, htfPeriod);
  const rsi = rsiSeries(series, rsiPeriod)[index];
  if (Number.isNaN(rsi) || trend === 0) return { action: 'hold', reason: 'Warming up' };

  if (position === 'long') {
    if (rsi > exit) return { action: 'sell', reason: `RSI ${rsi.toFixed(0)} > ${exit}` };
    if (trend < 0) return { action: 'sell', reason: 'Higher timeframe turned down' };
    return { action: 'hold', reason: '' };
  }
  if (position === 'short') {
    if (rsi < 100 - exit) return { action: 'buy', reason: `RSI ${rsi.toFixed(0)} < ${100 - exit}` };
    if (trend > 0) return { action: 'buy', reason: 'Higher timeframe turned up' };
    return { action: 'hold', reason: '' };
  }
  if (trend > 0 && rsi < entry) return { action: 'buy', reason: `Uptrend, RSI ${rsi.toFixed(0)} < ${entry}` };
  if (trend < 0 && rsi > 100 - entry) return { action: 'sell', reason: `Downtrend, RSI ${rsi.toFixed(0)} > ${100 - entry}` };
  return { action: 'hold', reason: '' };
};

const strategy: StrategyDefinition = {
  id: 'mtf-trend-pullback',
  name: 'MTF trend pullback',
  description: 'Higher-timeframe trend (last finished day or week vs its EMA) with RSI pullback entries on the trading timeframe; exit on RSI recovery or a trend turn.',
  handler,
  parameters,
  minBars: (params, interval) => Math.max(higherTimeframeBars(Number(params.htfPeriod ?? 10), interval), Number(params.rsiPeriod ?? 4) * 10),
};

export default strategy;
