"use client";


export const MIN_BPM = 30;
export const MAX_BPM = 240;
export const DEFAULT_BPM = 90;

export function clampBpm(value: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
}

// ─── Sidebar control ──────────────────────────────────────────────────────────
