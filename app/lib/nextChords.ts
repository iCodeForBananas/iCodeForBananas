import { progressionKeyMode, type KeyMode } from "./chordProgressions";
import type { FeelingProgression } from "./progressionCatalog";

// ── What could come next ────────────────────────────────────────────────────
//
// Suggestions for the chord to add after a progression's last one, ranked by
// what actually follows that chord across the catalog's progressions in the
// same key mode. Each progression is a loop, so its last chord is followed by
// its first. A chord followed by itself (the blues' I–I) is left out: holding
// a chord longer is not a new one.

export interface NextChord {
  /** Roman numeral, spelled as the catalog spells it. */
  roman: string;
  /** How many times it follows the last chord across the catalog. */
  count: number;
  /** Its share of everything that follows the last chord, 0–1. */
  share: number;
  /** What the move does, in a few words. */
  role: string;
}

const tokens = (pattern: string): string[] => pattern.split("–").map((t) => t.trim());

type Table = Map<string, Map<string, number>>;
const tables = new Map<string, Table>();

const tableFor = (catalog: FeelingProgression[], mode: KeyMode): Table => {
  const cacheKey = `${mode}:${catalog.length}`;
  const cached = tables.get(cacheKey);
  if (cached) return cached;
  const table: Table = new Map();
  for (const p of catalog) {
    if (progressionKeyMode(p.pattern) !== mode) continue;
    const t = tokens(p.pattern);
    t.forEach((from, i) => {
      const to = t[(i + 1) % t.length];
      if (to === from) return;
      const row = table.get(from) ?? new Map<string, number>();
      row.set(to, (row.get(to) ?? 0) + 1);
      table.set(from, row);
    });
  }
  tables.set(cacheKey, table);
  return table;
};

const ROLES: Record<KeyMode, Record<string, string>> = {
  major: {
    I: "Resolves home",
    V: "Builds tension",
    "vii°": "Builds tension",
    IV: "Lifts away",
    ii: "Lifts away",
    vi: "Turns darker",
    iii: "Turns darker",
  },
  minor: {
    i: "Resolves home",
    V: "Builds tension",
    v: "Builds tension",
    VII: "Builds tension",
    iv: "Lifts away",
    "ii°": "Lifts away",
    VI: "Turns brighter",
    III: "Turns brighter",
  },
};

/** What moving to this chord does in the key; anything outside the key is borrowed. */
export const chordRole = (roman: string, mode: KeyMode): string => ROLES[mode][roman] ?? "Borrowed colour";

/**
 * Up to `limit` chords to add after the pattern's last chord, most common
 * first. Ties go to chords inside the key, then to the catalog's order.
 */
export const nextChordSuggestions = (pattern: string, catalog: FeelingProgression[], limit = 6): NextChord[] => {
  const mode = progressionKeyMode(pattern);
  const t = tokens(pattern);
  const last = t[t.length - 1];
  const row = tableFor(catalog, mode).get(last);
  if (!row) {
    // A chord the catalog never uses: offer the key's own anchors.
    const fallback = mode === "major" ? ["I", "IV", "V", "vi"] : ["i", "iv", "V", "VI"];
    return fallback.filter((r) => r !== last).map((roman) => ({ roman, count: 0, share: 0, role: chordRole(roman, mode) }));
  }
  const total = [...row.values()].reduce((a, b) => a + b, 0);
  const inKey = (r: string) => (r in ROLES[mode] ? 0 : 1);
  return [...row]
    .sort((a, b) => b[1] - a[1] || inKey(a[0]) - inKey(b[0]))
    .slice(0, limit)
    .map(([roman, count]) => ({ roman, count, share: count / total, role: chordRole(roman, mode) }));
};
