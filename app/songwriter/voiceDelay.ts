/** Bounds and default for Voice mode's pause before a line is saved, in seconds. */
export const DELAY_MIN = 0.5;
export const DELAY_MAX = 10;
export const DELAY_DEFAULT = 3;
export const DELAY_STEP = 0.1;
export const DELAY_KEY = "songwriter.voice-save-delay";

/**
 * A typed or stored delay as seconds, kept to one decimal and inside the
 * bounds; null when it isn't a number at all (an empty or half-typed field).
 */
export function parseDelay(raw: string | null | undefined): number | null {
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  return Math.min(DELAY_MAX, Math.max(DELAY_MIN, Math.round(n * 10) / 10));
}
