import { describe, expect, it } from "vitest";
import { loadCachedLogs, saveCachedLogs } from "./logCache";

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("logCache", () => {
  it("round-trips per user", () => {
    const s = memoryStorage();
    saveCachedLogs("a", [{ id: "1" }], s);
    expect(loadCachedLogs("a", s)).toEqual([{ id: "1" }]);
    expect(loadCachedLogs("b", s)).toBeNull();
  });

  it("ignores corrupt or non-array entries", () => {
    const s = memoryStorage();
    s.setItem("workout-logs:v1:a", "{not json");
    expect(loadCachedLogs("a", s)).toBeNull();
    s.setItem("workout-logs:v1:a", '{"x":1}');
    expect(loadCachedLogs("a", s)).toBeNull();
  });

  it("swallows storage errors", () => {
    const throwing = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("quota"); } };
    expect(loadCachedLogs("a", throwing)).toBeNull();
    expect(() => saveCachedLogs("a", [], throwing)).not.toThrow();
  });
});
