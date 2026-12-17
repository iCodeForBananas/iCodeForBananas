import { describe, expect, it } from "vitest";
import { barFailures, comboKey, gridSize, MAX_SWEEP, neighbourKeys, paramGrid, parseCsv, seededShuffle, sweepCombinations, TIMEFRAME_FOR_INTERVAL, type Score } from "./agentBacktest";
import type { StrategyParameter } from "@/app/strategies/types";
import { APP_INTERVALS } from "@/trading/runtime/app-deployments";

describe("parseCsv", () => {
  it("reads rows oldest first and skips bad ones", () => {
    const rows = parseCsv("Date,Open,High,Low,Close,Volume\n2024-01-02T14:30:00Z,2,3,1,2.5,100\n2024-01-02T13:30:00Z,1,2,1,1.5,\nbad,row\n2024-01-03T13:30:00Z,0,1,1,1,1\n");
    expect(rows.map((r) => r.close)).toEqual([1.5, 2.5]);
    expect(rows[1].volume).toBe(100);
  });
});

describe("sweepCombinations", () => {
  it("crosses every swept value with the fixed ones", () => {
    expect(sweepCombinations({ a: 1, b: true }, { a: [1, 2], c: ["x", "y"] })).toEqual([
      { a: 1, b: true, c: "x" },
      { a: 1, b: true, c: "y" },
      { a: 2, b: true, c: "x" },
      { a: 2, b: true, c: "y" },
    ]);
  });
  it("caps the size", () => {
    const many = Array.from({ length: 50 }, (_, i) => i);
    expect(() => sweepCombinations({}, { a: many, b: many })).toThrow(String(MAX_SWEEP));
  });
});

it("has a dataset timeframe for every live interval", () => {
  expect(Object.keys(TIMEFRAME_FOR_INTERVAL).sort()).toEqual([...APP_INTERVALS].sort());
});

const score = (over: Partial<Score> = {}): Score => ({
  params: {}, inSamplePct: 20, outOfSamplePct: 10, outOfSampleBuyHoldPct: 5, totalPct: 30, buyHoldPct: 10,
  trades: 40, winRatePct: 55, profitFactor: 1.4, maxDrawdownPct: 15, sharpe: 1, holdoutStart: null, ...over,
});

describe("barFailures", () => {
  it("passes a run that clears every line", () => {
    expect(barFailures(score(), true)).toEqual([]);
  });
  it("names each line a run misses", () => {
    const f = barFailures(score({ trades: 12, outOfSamplePct: -1, profitFactor: 1.1, maxDrawdownPct: 40 }), false);
    expect(f).toHaveLength(4);
  });
  it("makes long-only runs beat buy and hold out of sample", () => {
    const s = score({ outOfSamplePct: 4, outOfSampleBuyHoldPct: 8 });
    expect(barFailures(s, true).join()).toMatch(/buy and hold/);
    expect(barFailures(s, false)).toEqual([]);
  });
});

describe("paramGrid and neighbours", () => {
  const defs: StrategyParameter[] = [
    { key: "p", name: "P", description: "", type: "number", default: 14, min: 5, max: 30, step: 1 },
    { key: "f", name: "F", description: "", type: "boolean", default: true },
  ];
  const grid = paramGrid(defs, 4);
  it("spreads values over the range, snapped to the step, default included", () => {
    expect(grid.p).toEqual([5, 13, 14, 22, 30]);
    expect(grid.f).toEqual([true]);
    expect(gridSize(grid)).toBe(5);
  });
  it("finds the settings one grid step away", () => {
    expect(neighbourKeys({ p: 14, f: true }, grid).sort()).toEqual([comboKey({ p: 13, f: true }), comboKey({ p: 22, f: true })].sort());
    expect(neighbourKeys({ p: 5, f: true }, grid)).toEqual([comboKey({ p: 13, f: true })]);
  });
  it("keys combinations regardless of key order", () => {
    expect(comboKey({ a: 1, b: 2 })).toBe(comboKey({ b: 2, a: 1 }));
  });
});

describe("seededShuffle", () => {
  it("is a repeatable permutation", () => {
    const xs = Array.from({ length: 20 }, (_, i) => i);
    expect(seededShuffle(xs, 7)).toEqual(seededShuffle(xs, 7));
    expect(seededShuffle(xs, 7)).not.toEqual(seededShuffle(xs, 8));
    expect(seededShuffle(xs, 7).sort((a, b) => a - b)).toEqual(xs);
  });
});
