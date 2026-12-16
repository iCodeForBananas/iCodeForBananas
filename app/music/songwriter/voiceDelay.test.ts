import { describe, expect, it } from "vitest";
import { DELAY_MAX, DELAY_MIN, parseDelay } from "./voiceDelay";

describe("parseDelay", () => {
  it("accepts decimals to a tenth", () => {
    expect(parseDelay("2.5")).toBe(2.5);
    expect(parseDelay("1")).toBe(1);
    expect(parseDelay("2.34")).toBe(2.3);
  });
  it("keeps the delay inside its bounds", () => {
    expect(parseDelay("0")).toBe(DELAY_MIN);
    expect(parseDelay("99")).toBe(DELAY_MAX);
  });
  it("is null for nothing or not a number", () => {
    expect(parseDelay("")).toBeNull();
    expect(parseDelay(null)).toBeNull();
    expect(parseDelay("abc")).toBeNull();
  });
});
