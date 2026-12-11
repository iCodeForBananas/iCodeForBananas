import { describe, expect, it } from "vitest";
import { cap, readArray, sessionId, writeArray } from "./storage";
import { memoryStore } from "./memoryStore.test-helper";

describe("readArray / writeArray", () => {
  it("round-trips, caps to the newest, and removes when empty", () => {
    const s = memoryStore();
    writeArray(s, "k", [1, 2, 3], 2);
    expect(readArray(s, "k")).toEqual([2, 3]);
    writeArray(s, "k", []);
    expect(s.map.has("k")).toBe(false);
  });
  it("reads junk and missing storage as empty", () => {
    const s = memoryStore();
    s.setItem("k", "{not json");
    expect(readArray(s, "k")).toEqual([]);
    expect(readArray(null, "k")).toEqual([]);
    expect(writeArray(null, "k", [1])).toBe(false);
  });
  it("cap keeps the newest", () => {
    expect(cap([1, 2, 3], 2)).toEqual([2, 3]);
    expect(cap([1], 5)).toEqual([1]);
  });
});

describe("sessionId", () => {
  it("keeps the id while events keep coming and starts a new one after the gap", () => {
    const s = memoryStore();
    let n = 0;
    const id = () => `id${++n}`;
    expect(sessionId(s, "sess", 1000, 0, id)).toBe("id1");
    expect(sessionId(s, "sess", 1000, 900, id)).toBe("id1");
    expect(sessionId(s, "sess", 1000, 1800, id)).toBe("id1");
    expect(sessionId(s, "sess", 1000, 2900, id)).toBe("id2");
    expect(sessionId(null, "sess", 1000, 0, id)).toBe("no-session");
  });
});
