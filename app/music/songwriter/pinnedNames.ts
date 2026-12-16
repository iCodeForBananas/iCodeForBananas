import type { LeadSheetMetadata } from "./shared";

// ─── Progressions pinned to a song ───────────────────────────────────────────
//
// While writing, a song collects the progressions being tried for it. They are
// kept by name on the sheet's metadata, in the order they were pinned, so the
// list comes back on any device the song is opened on. Names are unique across
// the catalog (it selects by them), so a name is all a pin needs to be.

/** The metadata key the pins live under. */
export const PINNED_KEY = "progressions";

/** The pinned names, in pin order. Anything that isn't a list of strings reads as no pins. */
export function pinnedFromMetadata(metadata: LeadSheetMetadata | null | undefined): string[] {
  const raw = metadata?.[PINNED_KEY];
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((n): n is string => typeof n === "string" && n.trim() !== ""))];
}

/** Pins a name at the end, or takes it off when it is already there. */
export function togglePin(pinned: string[], name: string): string[] {
  return pinned.includes(name) ? pinned.filter((n) => n !== name) : [...pinned, name];
}
