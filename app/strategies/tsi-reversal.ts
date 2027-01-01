// True Strength Index reversal
// TSI (William Blau) is a double-smoothed momentum oscillator: the EMA of the
// EMA of bar-to-bar close changes, over the same double EMA of their absolute
// size, times 100. Short settings make it a short-term overbought/oversold
// gauge. Buy when TSI falls to the oversold level and has turned up from the
// prior bar; sell once it climbs to the exit level, on a close above the prior
// bar's high, or after max bars. Long only, optionally only above the 200 SMA.
// Idea from Micaletti (2023, SSRN 4339128), where a modified TSI ranked first
// of 17 short-term reversal indicators on US equity ETFs.

import { StrategyDefinition, StrategyHandler, StrategyParameter, OHLCBar } from './types';
import { memo } from './ta';

const parameters: StrategyParameter[] = [
  {
    key: 'longLength',
    name: 'Long EMA',
    description: 'First (slow) smoothing of close changes (default: 10)',
    type: 'number',
    default: 10,
    min: 4,
    max: 25,
    step: 3,
  },
  {
    key: 'shortLength',
    name: 'Short EMA',
    description: 'Second (fast) smoothing (default: 3)',
    type: 'number',
    default: 3,
    min: 2,
    max: 13,
    step: 1,
  },
  {
    key: 'entryLevel',
    name: 'Entry TSI',
    description: 'Buy when TSI is at or below this level (default: -30)',
    type: 'number',
    default: -30,
    min: -70,
    max: -10,
    step: 10,
  },
  {
    key: 'exitLevel',
    name: 'Exit TSI',
    description: 'Sell when TSI is at or above this level (default: 10)',
    type: 'number',
    default: 10,
    min: -20,
    max: 50,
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

function emaOf(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = new Array(values.length).fill(NaN);
  let prev = NaN;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (Number.isNaN(v)) continue;
    prev = Number.isNaN(prev) ? v : prev + k * (v - prev);
    out[i] = prev;
  }
  return out;
}

export function tsiArray(series: OHLCBar[], longLength: number, shortLength: number): number[] {
  return memo(series, `tsi_${longLength}_${shortLength}`, () => {
    const m: number[] = series.map((b, i) => (i === 0 ? NaN : b.close - series[i - 1].close));
    const a = m.map((v) => (Number.isNaN(v) ? NaN : Math.abs(v)));
    const num = emaOf(emaOf(m, longLength), shortLength);
    const den = emaOf(emaOf(a, longLength), shortLength);
    // Let the EMAs settle for about one long length before trusting them.
    return num.map((n, i) => (i <= longLength || !(den[i] > 0) ? NaN : (100 * n) / den[i]));
  });
}

const handler: StrategyHandler = ({ current, series, index, params, position }) => {
  const longLength = (params.longLength as number) || 10;
  const shortLength = (params.shortLength as number) || 3;
  const entryLevel = (params.entryLevel as number) ?? -30;
  const exitLevel = (params.exitLevel as number) ?? 10;
  const maxBars = (params.maxBars as number) || 10;
  const trendFilter = (params.trendFilter as boolean) ?? false;

  const tsi = tsiArray(series, longLength, shortLength);
  const now = tsi[index];
  const prev = index > 0 ? tsi[index - 1] : NaN;
  if (Number.isNaN(now) || Number.isNaN(prev)) return { action: 'hold', reason: 'Warming up' };

  const isEntry = (i: number) => i > 0 && tsi[i - 1] <= entryLevel && tsi[i] > tsi[i - 1];

  if (position === 'long') {
    if (now >= exitLevel) return { action: 'sell', reason: `TSI ${now.toFixed(1)} at or above ${exitLevel}` };
    if (current.close > series[index - 1].high) {
      return { action: 'sell', reason: `Close ${current.close.toFixed(2)} above prior high ${series[index - 1].high.toFixed(2)}` };
    }
    let held = 0;
    for (let i = index - 1; i >= Math.max(1, index - maxBars); i--) {
      held++;
      if (isEntry(i)) break;
    }
    if (held >= maxBars) return { action: 'sell', reason: `Held ${maxBars} bars` };
    return { action: 'hold', reason: '' };
  }

  if (!isEntry(index)) return { action: 'hold', reason: '' };
  const aboveTrend = !trendFilter || (current.sma200 != null && current.close > current.sma200);
  if (!aboveTrend) return { action: 'hold', reason: '' };
  return { action: 'buy', reason: `TSI(${longLength},${shortLength}) turned up from ${prev.toFixed(1)}, at or below ${entryLevel}` };
};

const strategy: StrategyDefinition = {
  id: 'tsi-reversal',
  name: 'TSI Reversal',
  description: 'Buy when the True Strength Index turns up from oversold (optionally above the 200 SMA), sell when it reaches the exit level, on a close above the prior high, or after max bars. Long only.',
  handler,
  parameters,
};

export default strategy;
