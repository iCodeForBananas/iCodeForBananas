import { describe, expect, it } from "vitest";
import { MAX_SWEEP, parseCsv, sweepCombinations, TIMEFRAME_FOR_INTERVAL } from "./agentBacktest";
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
