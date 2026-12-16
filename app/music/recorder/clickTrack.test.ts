import { describe, expect, it } from "vitest";
import { beatsBetween } from "./clickTrack";

describe("beatsBetween", () => {
  it("lands a beat every 60/bpm seconds from the start", () => {
    const beats = beatsBetween(10, 120, 10, 12);
    expect(beats.map((b) => b.time)).toEqual([10, 10.5, 11, 11.5]);
    expect(beats.map((b) => b.index)).toEqual([0, 1, 2, 3]);
  });

  it("accents the first beat of each bar", () => {
    expect(beatsBetween(0, 60, 0, 9).map((b) => b.accent)).toEqual([true, false, false, false, true, false, false, false, true]);
    expect(beatsBetween(0, 60, 0, 4, 3).map((b) => b.accent)).toEqual([true, false, false, true]);
  });

  it("schedules each beat exactly once across consecutive windows", () => {
    const seen: number[] = [];
    for (let t = 0; t < 5; t += 0.12) seen.push(...beatsBetween(0, 97, t, t + 0.12).map((b) => b.index));
    expect(seen).toEqual([...seen.keys()]);
    expect(seen.length).toBe(Math.ceil((5.04 * 97) / 60));
  });

  it("gives nothing before the start", () => {
    expect(beatsBetween(5, 100, 0, 4.9)).toEqual([]);
  });
});
