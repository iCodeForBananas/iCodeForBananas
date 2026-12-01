import { describe, expect, it } from "vitest";
import { bestFit } from "./playFit";

describe("bestFit", () => {
  it("lays four chords in one row on a wide screen and two by two on a tall one", () => {
    expect(bestFit(4, 1200, 700).cols).toBe(4);
    expect(bestFit(4, 800, 1000).cols).toBe(2);
  });

  it("grows the diagrams to fill the space, within limits", () => {
    const { zoom } = bestFit(4, 1200, 700);
    expect(zoom).toBeGreaterThan(1.5);
    expect(bestFit(1, 10_000, 10_000).zoom).toBe(4);
    expect(bestFit(8, 100, 100).zoom).toBe(0.6);
  });
});
