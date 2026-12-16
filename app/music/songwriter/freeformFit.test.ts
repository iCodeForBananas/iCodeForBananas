import { describe, expect, it } from "vitest";
import { FONT_STEPS, PHONE_MIN_FONT, fitColumns, maxColumns } from "./freeformFit";

describe("maxColumns", () => {
  it("counts columns of at least 18em with the gaps between them", () => {
    // 18em at 16px = 288px; 3 columns need 3*288 + 2*40 = 944.
    expect(maxColumns(944, 16)).toBe(3);
    expect(maxColumns(943, 16)).toBe(2);
  });

  it("always allows one column, however narrow", () => {
    expect(maxColumns(200, 16)).toBe(1);
  });
});

describe("fitColumns", () => {
  it("takes the largest type that fits in the most columns", () => {
    // Pretend the song fits once there are 4 columns, at any size: at 1400px
    // that first happens at 17px (1440 / (18 * 17 + 40) = 4.2).
    expect(fitColumns(1400, (cols) => cols >= 4)).toEqual({ cols: 4, fontPx: 17, scroll: false });
  });

  it("drops columns the song doesn't need at that size", () => {
    expect(fitColumns(1400, () => true)).toEqual({ cols: 1, fontPx: FONT_STEPS[0], scroll: false });
  });

  it("falls back to scrolling at the smallest size", () => {
    const smallest = FONT_STEPS[FONT_STEPS.length - 1];
    expect(fitColumns(1000, () => false)).toEqual({ cols: maxColumns(1000, smallest), fontPx: smallest, scroll: true });
  });

  it("keeps the type readable on a phone and scrolls instead", () => {
    expect(fitColumns(360, () => false)).toEqual({ cols: 1, fontPx: PHONE_MIN_FONT, scroll: true });
  });
});
