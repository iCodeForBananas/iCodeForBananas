const UNITS: [limit: number, seconds: number, unit: string][] = [
  [60, 1, "s"],
  [3600, 60, "m"],
  [86400, 3600, "h"],
  [86400 * 7, 86400, "d"],
  [86400 * 30, 86400 * 7, "w"],
  [86400 * 365, 86400 * 30, "mo"],
];

/** "just now", "5m ago", "3d ago", "2y ago". Future times read as "just now". */
export function timeAgo(then: number | string | Date, now: number = Date.now()): string {
  const t = then instanceof Date ? then.getTime() : typeof then === "string" ? Date.parse(then) : then;
  if (Number.isNaN(t)) return "";
  const s = Math.floor((now - t) / 1000);
  if (s < 60) return "just now";
  for (const [limit, size, unit] of UNITS) {
    if (s < limit) return `${Math.floor(s / size)}${unit} ago`;
  }
  return `${Math.floor(s / (86400 * 365))}y ago`;
}

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
