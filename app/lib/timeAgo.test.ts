import { describe, expect, it } from "vitest";
import { formatDuration, timeAgo } from "./timeAgo";

const NOW = Date.UTC(2026, 11, 1, 12, 0, 0);

describe("timeAgo", () => {
  it("reads under a minute, and the future, as just now", () => {
    expect(timeAgo(NOW - 30_000, NOW)).toBe("just now");
    expect(timeAgo(NOW + 60_000, NOW)).toBe("just now");
  });

  it("picks the largest whole unit", () => {
    expect(timeAgo(NOW - 5 * 60_000, NOW)).toBe("5m ago");
    expect(timeAgo(NOW - 3 * 3_600_000, NOW)).toBe("3h ago");
    expect(timeAgo(NOW - 2 * 86_400_000, NOW)).toBe("2d ago");
    expect(timeAgo(NOW - 14 * 86_400_000, NOW)).toBe("2w ago");
    expect(timeAgo(NOW - 60 * 86_400_000, NOW)).toBe("2mo ago");
    expect(timeAgo(NOW - 800 * 86_400_000, NOW)).toBe("2y ago");
  });

  it("accepts ISO strings and Dates, and returns empty for garbage", () => {
    expect(timeAgo(new Date(NOW - 3_600_000).toISOString(), NOW)).toBe("1h ago");
    expect(timeAgo(new Date(NOW - 3_600_000), NOW)).toBe("1h ago");
    expect(timeAgo("not a date", NOW)).toBe("");
  });
});

describe("formatDuration", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(75)).toBe("1:15");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
});
