// Trading Chart Types

export interface PricePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** Shares traded in the bar; absent where the source has none. */
  volume?: number;
  donchianMiddle?: number;
  ema?: number;
  trailstopSma?: number;
}

export enum PositionSide {
  LONG = "LONG",
  SHORT = "SHORT",
}

// Algo Backtest Types

export interface BacktestTrade {
  id: string;
  side: PositionSide;
  entryPrice: number;
  entryTime: number;
  exitPrice: number;
  exitTime: number;
  pnl: number;
  pnlPercent: number;
  reason: string;
  /** Per-bar trailing stop prices, recorded from entry to exit. Only present when
   *  a stop was active (EMA-based or fixed percentage). Used for chart visualization. */
  trailingSeries?: { time: number; price: number }[];
}

// Extended price point with computed indicators for strategy
export interface IndicatorData extends PricePoint {
  sma20?: number;
  sma50?: number;
  sma200?: number;
  ema9?: number;
  ema21?: number;
  rsi?: number;
  macd?: number;
  macdSignal?: number;
  macdHistogram?: number;
  atr?: number;
  upperBand?: number;
  lowerBand?: number;
  midLine?: number;
  prevClose?: number;
  prevHigh?: number;
  prevLow?: number;
  // Dynamic indicators (keyed by period) for parameterized strategies
  [key: `sma${number}`]: number | undefined;
  [key: `ema${number}`]: number | undefined;
  // Dynamic MACD indicators (keyed by fast_slow_signal periods)
  [key: `macd_${number}_${number}_${number}`]: number | undefined;
  [key: `macdSignal_${number}_${number}_${number}`]: number | undefined;
  [key: `macdHistogram_${number}_${number}_${number}`]: number | undefined;
  // Dynamic Donchian indicators (keyed by period)
  [key: `donchian_${number}_upperBand`]: number | undefined;
  [key: `donchian_${number}_lowerBand`]: number | undefined;
  [key: `donchian_${number}_midLine`]: number | undefined;
}
