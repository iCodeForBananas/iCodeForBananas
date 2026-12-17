import { describe, expect, it } from "vitest";
import { higherTimeframeBars, higherTimeframeEma, higherTimeframeTrend, isIntraday, rsiSeries } from "./higher-timeframe";
import type { OHLCBar } from "./types";

const HOUR = 3_600_000;
/** `days` sessions of 7 hourly bars from 14:30 UTC (09:30 ET), closing at `closeOf(day, bar)`. */
function hourly(days: number, closeOf: (day: number, bar: number) => number): OHLCBar[] {
  const out: OHLCBar[] = [];
  const start = Date.UTC(2026, 0, 5, 14, 30); // a Monday
  for (let d = 0; d < days; d++)
    for (let b = 0; b < 7; b++) {
      const c = closeOf(d, b);
      out.push({ time: start + d * 24 * HOUR + b * HOUR, open: c, high: c + 1, low: c - 1, close: c, volume: 1 } as OHLCBar);
    }
  return out;
}

describe("higherTimeframeEma", () => {
  it("rolls intraday bars into days and only sees finished ones", () => {
    const s = hourly(6, (d, b) => 100 + d * 10 + b);
    const { ema, closes } = higherTimeframeEma(s, 3);
    // Day 0's close (106) is known from day 1's first bar, not during day 0.
    expect(closes[6]).toBeNaN();
    expect(closes[7]).toBe(106);
    // SMA seed of the first 3 daily closes (106, 116, 126) from day 3's first bar.
    expect(ema[20]).toBeNaN();
    expect(ema[21]).toBeCloseTo(116);
    // A change late in a day can't move that day's EMA value: no lookahead.
    const t = hourly(6, (d, b) => (d === 4 && b === 6 ? 1000 : 100 + d * 10 + b));
    expect(higherTimeframeEma(t, 3).ema[29]).toBeCloseTo(ema[29]);
  });

  it("calls the trend from the last finished close against the EMA", () => {
    const up = hourly(8, (d, b) => 100 + d * 10 + b);
    expect(higherTimeframeTrend(up, up.length - 1, 3)).toBe(1);
    const down = hourly(8, (d, b) => 300 - d * 10 - b);
    expect(higherTimeframeTrend(down, down.length - 1, 3)).toBe(-1);
    expect(higherTimeframeTrend(up, 3, 3)).toBe(0);
  });
});

describe("helpers", () => {
  it("tells intraday from daily bars", () => {
    expect(isIntraday(hourly(3, () => 1))).toBe(true);
    const daily = Array.from({ length: 10 }, (_, i) => ({ time: i * 86_400_000 }));
    expect(isIntraday(daily)).toBe(false);
  });
  it("sizes live history in whole days or weeks", () => {
    expect(higherTimeframeBars(10, "1h")).toBe(12 * 7);
    expect(higherTimeframeBars(10, "1d")).toBe(12 * 5);
  });
  it("computes RSI: 100 on a straight rise", () => {
    const s = hourly(2, (d, b) => 100 + d * 7 + b);
    const r = rsiSeries(s, 4);
    expect(r[2]).toBeNaN();
    expect(r[10]).toBe(100);
  });
});
