import { describe, expect, it } from "vitest";
import { shapeMidi } from "./strum";
import { DROP_D_TUNING, STANDARD_TUNING } from "./tunings";

describe("shapeMidi", () => {
  it("plays each ringing string at its fret, low string first", () => {
    // Open C: x32010 → C3 E3 G3 C4 E4
    expect(shapeMidi([-1, 3, 2, 0, 1, 0], STANDARD_TUNING.midi)).toEqual([48, 52, 55, 60, 64]);
  });
  it("follows the tuning", () => {
    // Open D power chord in drop D: 000xxx → D2 A2 D3
    expect(shapeMidi([0, 0, 0, -1, -1, -1], DROP_D_TUNING.midi)).toEqual([38, 45, 50]);
  });
});
