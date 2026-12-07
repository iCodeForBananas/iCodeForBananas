import { describe, expect, it } from "vitest";
import { formatRemaining } from "./format";

describe("formatRemaining", () => {
  it("shows minutes and padded seconds from a minute up", () => {
    expect(formatRemaining(120)).toBe("2:00");
    expect(formatRemaining(90)).toBe("1:30");
    expect(formatRemaining(65)).toBe("1:05");
    expect(formatRemaining(60)).toBe("1:00");
  });

  it("shows bare seconds below a minute", () => {
    expect(formatRemaining(59)).toBe("59");
    expect(formatRemaining(30)).toBe("30");
    expect(formatRemaining(0)).toBe("0");
  });

  it("rounds partial seconds up and never goes negative", () => {
    expect(formatRemaining(29.2)).toBe("30");
    expect(formatRemaining(-3)).toBe("0");
  });
});
