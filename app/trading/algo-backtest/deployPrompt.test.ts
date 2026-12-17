import { describe, expect, it } from "vitest";
import { getDefaultParams } from "@/app/strategies";
import { DEFAULT_SIZING, LEGACY_SIZING } from "@/app/lib/backtest-engine";
import { INTERVALS, validateDeployments, type Deployment } from "@/trading/runtime/config";
import {
  BARS_PER_SESSION,
  LIMIT_OFF_PCT,
  LIVE_INTERVALS,
  PAUSE_FOREVER_BARS,
  RISK_KEYS,
  guaranteedSessions,
  historyWindow,
  riskFields,
  runtimeLacks,
  type RunSettings,
} from "./deployPrompt";

type Params = Record<string, number | boolean | string>;

/** A run with fixed sizing and no stop: everything the runtime can take literally. */
const fixedRun = (over: Partial<RunSettings> = {}, sizing: Partial<RunSettings["sizing"]> = {}): RunSettings => ({
  stopLossPercent: 0,
  takeProfitPercent: 0,
  enableShorts: true,
  positionSizePercent: 100,
  commissionBps: 1,
  slippageBps: 2,
  ...over,
  sizing: { ...DEFAULT_SIZING, mode: "fixed", useStopLoss: false, useTakeProfit: false, maxDrawdownPercent: 25, drawdownPauseBars: 20, ...sizing },
});

/** The risk fields as key -> value (null when unknown). */
const risk = (run: RunSettings, capital = 10_000) => Object.fromEntries(riskFields(run, capital).map((f) => [f.key, f.value]));
const note = (run: RunSettings, key: string) => riskFields(run, 10_000).find((f) => f.key === key)?.note;
const lacks = (run: RunSettings, params: Params = getDefaultParams("ema-price-cross")) => runtimeLacks(run, params);

describe("matches the runtime", () => {
  it("knows exactly the runtime's intervals", () => {
    expect(new Set(Object.values(LIVE_INTERVALS))).toEqual(new Set(Object.keys(INTERVALS)));
    expect(new Set(Object.keys(BARS_PER_SESSION))).toEqual(new Set(Object.keys(INTERVALS)));
  });
});

describe("riskFields: the run's own values", () => {
  it("sets every risk field", () => {
    expect(riskFields(fixedRun(), 10_000).map((f) => f.key)).toEqual([...RISK_KEYS]);
  });

  it("takes the run's shorts, size, drawdown and capital literally", () => {
    expect(risk(fixedRun({ enableShorts: false, positionSizePercent: 50 }, { maxDrawdownPercent: 12, drawdownPauseBars: 7 }), 25_000)).toEqual({
      startingEquity: "25000",
      enableShorts: "false",
      positionSizePct: "50",
      maxDailyLossPct: String(LIMIT_OFF_PCT),
      drawdownLimitPct: "12",
      drawdownPauseBars: "7",
    });
  });

  it("turns the daily loss limit off, since the backtest has none", () => {
    expect(risk(fixedRun()).maxDailyLossPct).toBe(String(LIMIT_OFF_PCT));
    expect(note(fixedRun(), "maxDailyLossPct")).toBe("off: the backtest had no daily loss limit");
  });

  it("uses the size the engine actually traded when the gap cap cut it", () => {
    const run = fixedRun({ positionSizePercent: 100, stopLossPercent: 2 }, { useStopLoss: true, atrStopMultiple: 0, gapShockPercent: 20, maxGapLossPercent: 10 });
    expect(risk(run).positionSizePct).toBe("50");
  });

  it("leaves risk-based sizing unknown, saying why", () => {
    const run = fixedRun({ enableShorts: false, positionSizePercent: 50 }, { mode: "risk", useStopLoss: true, atrStopMultiple: 2, riskPercent: 1 });
    const f = riskFields(run, 10_000).find((x) => x.key === "positionSizePct")!;
    expect(f.value).toBeNull();
    expect(f.unknown).toContain("the run sized each trade by risk (1% of equity per stop distance");
  });

  it("writes no drawdown limit as off", () => {
    expect(risk(fixedRun({}, { maxDrawdownPercent: 0 })).drawdownLimitPct).toBe(String(LIMIT_OFF_PCT));
  });

  it("writes a drawdown pause of 0 (never again) as a pause that never ends", () => {
    const run = fixedRun({}, { maxDrawdownPercent: 20, drawdownPauseBars: 0 });
    expect(risk(run).drawdownLimitPct).toBe("20");
    expect(risk(run).drawdownPauseBars).toBe(String(PAUSE_FOREVER_BARS));
  });

  it("gives values the runtime accepts", () => {
    for (const sizing of [{}, { maxDrawdownPercent: 0 }, { maxDrawdownPercent: 20, drawdownPauseBars: 0 }]) {
      const r = risk(fixedRun({}, sizing));
      const d: Deployment = {
        strategyId: "ema-price-cross",
        symbol: "SPY",
        interval: "1d",
        enableShorts: r.enableShorts === "true",
        ...Object.fromEntries(["startingEquity", "positionSizePct", "maxDailyLossPct", "drawdownLimitPct", "drawdownPauseBars"].map((k) => [k, Number(r[k])])),
      };
      expect(validateDeployments([d]), JSON.stringify(sizing)).toEqual([]);
    }
  });
});

describe("historyWindow", () => {
  it("250 hourly bars never fit; the rest get the fewest days that always hold them", () => {
    expect(historyWindow("1h", 250)).toMatchObject({ fits: false, historyDays: 40 });
    for (const [interval, minBars] of [["1h", 150], ["15min", 375], ["30min", 300], ["1d", 805], ["5min", 2]] as const) {
      const w = historyWindow(interval, minBars);
      expect(w.fits, `${interval} ${minBars}`).toBe(true);
      expect(guaranteedSessions(w.historyDays) * BARS_PER_SESSION[interval]).toBeGreaterThanOrEqual(minBars);
      expect(guaranteedSessions(w.historyDays - 1) * BARS_PER_SESSION[interval]).toBeLessThan(minBars);
    }
  });
});

describe("runtimeLacks: listed, not analyzed", () => {
  it("lists the run's stop, target and reversal plainly", () => {
    const run = fixedRun({ stopLossPercent: 3, takeProfitPercent: 6 }, { useStopLoss: true, useTakeProfit: true, atrStopMultiple: 0, allowReversal: true });
    expect(lacks(run)).toEqual(expect.arrayContaining(["Stop loss 3%", "Take profit 6%", "Reversal on an opposite signal"]));
  });

  it("uses the stop a sweep ran this result with, and the ATR stop when on", () => {
    expect(lacks(fixedRun({ stopLossPercent: 1 }, { useStopLoss: true, atrStopMultiple: 0 }), { ...getDefaultParams("ema-price-cross"), stopLossPercent: 4.5 })).toContain("Stop loss 4.5%");
    expect(lacks(fixedRun({}, { useStopLoss: true, atrStopMultiple: 2.5 }))).toContain("ATR stop loss, 2.5 × ATR 14");
  });

  it("lists a trailing EMA stop and fractional shares", () => {
    expect(lacks(fixedRun(), { ...getDefaultParams("breakout"), trailingStopEmaPeriod: 21 })).toContain("Trailing EMA 21 stop");
    expect(lacks(fixedRun({}, { wholeShares: LEGACY_SIZING.wholeShares }))).toContain("Fractional shares (the runtime buys whole shares)");
  });

  it("is empty when the run used nothing the runtime lacks", () => {
    expect(lacks(fixedRun())).toEqual([]);
  });
});
