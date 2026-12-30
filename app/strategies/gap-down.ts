// Gap Down (fade the small gap, follow the large one)
// When a session opens below the prior session's close by at least a set
// percentage, either buy for the gap to fill (fade) or short for the move to
// keep going (follow), entering at the close of an early bar of the session
// and flat by the close. QuantRocket found buying down gaps after the open
// lost money while shorting them (open below the prior low, stock above its
// trend) had a Sharpe of 1.30 from 2014 to 2020, stronger in large caps and
// better entered a few minutes after the open; small gaps tend to fill.
// Intraday bars only: on daily bars it never trades.

import { StrategyDefinition, StrategyHandler, StrategyParameter } from './types';
import { sessionInfo, isIntraday, isFlattenBar } from './session';

const parameters: StrategyParameter[] = [
  {
    key: 'mode',
    name: 'Mode',
    description: 'fade: buy for the gap to fill; follow: short for the drop to continue (needs shorts)',
    type: 'select',
    default: 'fade',
    options: ['fade', 'follow'],
  },
  {
    key: 'minGapPct',
    name: 'Min Gap %',
    description: 'Session open must be at least this far below the prior close (default: 1)',
    type: 'number',
    default: 1,
    min: 0.5,
    max: 5,
    step: 0.5,
  },
  {
    key: 'maxGapPct',
    name: 'Max Gap %',
    description: 'Skip gaps larger than this (0 = no cap)',
    type: 'number',
    default: 0,
    min: 0,
    max: 10,
    step: 1,
  },
  {
    key: 'belowPriorLow',
    name: 'Open Below Prior Low',
    description: 'Only trade when the open is also below the prior session low',
    type: 'boolean',
    default: false,
  },
  {
    key: 'entryBar',
    name: 'Entry Bar',
    description: 'Enter at the close of this bar of the session (0 = first bar)',
    type: 'number',
    default: 0,
    min: 0,
    max: 3,
    step: 1,
  },
];

interface PriorSession {
  close: number;
  low: number;
}

function priorSession(series: { close: number; low: number }[], info: ReturnType<typeof sessionInfo>, start: number): PriorSession | null {
  let last = start - 1;
  while (last >= 0 && info.sessionBar[last] < 0) last--;
  if (last < 0) return null;
  const first = info.sessionStart[last];
  let low = Infinity;
  for (let i = first; i <= last; i++) if (series[i].low < low) low = series[i].low;
  return { close: series[last].close, low };
}

const handler: StrategyHandler = ({ current, series, index, params, position }) => {
  const mode = (params.mode as string) ?? 'fade';
  const minGap = (params.minGapPct as number) ?? 1;
  const maxGap = (params.maxGapPct as number) ?? 0;
  const belowPriorLow = (params.belowPriorLow as boolean) ?? false;
  const entryBar = (params.entryBar as number) ?? 0;

  const info = sessionInfo(series);
  if (!isIntraday(info, index)) return { action: 'hold', reason: 'Needs intraday bars' };
  const bar = info.sessionBar[index];
  const start = info.sessionStart[index];
  if (bar < 0) return { action: 'hold', reason: '' };
  const prior = priorSession(series, info, start);

  if (position) {
    const exit = position === 'long' ? 'sell' : 'buy';
    if (bar <= 0) return { action: exit, reason: 'Held past the close' };
    if (isFlattenBar(info, index)) return { action: exit, reason: 'Flat by the close' };
    if (prior && position === 'long' && current.close >= prior.close) {
      return { action: 'sell', reason: `Gap filled at ${prior.close.toFixed(2)}` };
    }
    if (position === 'short' && current.close > series[start].open) {
      return { action: 'buy', reason: `Back above the open ${series[start].open.toFixed(2)}` };
    }
    return { action: 'hold', reason: '' };
  }

  if (bar !== entryBar || isFlattenBar(info, index) || !prior) return { action: 'hold', reason: '' };
  const open = series[start].open;
  const gapPct = ((prior.close - open) / prior.close) * 100;
  if (gapPct < minGap) return { action: 'hold', reason: '' };
  if (maxGap > 0 && gapPct > maxGap) return { action: 'hold', reason: '' };
  if (belowPriorLow && !(open < prior.low)) return { action: 'hold', reason: '' };

  if (mode === 'follow') {
    if (current.close >= open) return { action: 'hold', reason: '' };
    return { action: 'sell', reason: `Gap down ${gapPct.toFixed(1)}%, still below the open` };
  }
  if (current.close >= prior.close) return { action: 'hold', reason: '' };
  return { action: 'buy', reason: `Gap down ${gapPct.toFixed(1)}%, fade for the fill` };
};

const strategy: StrategyDefinition = {
  id: 'gap-down',
  name: 'Gap Down Fade / Follow',
  description: 'Intraday: after a session opens a set % below the prior close, buy for the gap to fill (fade) or short for the drop to continue (follow), flat by the close.',
  handler,
  parameters,
};

export default strategy;
