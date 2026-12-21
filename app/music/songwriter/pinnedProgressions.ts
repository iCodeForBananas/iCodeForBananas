import { noteAtDegree, parseRomanPattern, progressionKeyMode, type KeyMode } from "../../lib/chordProgressions";
import { PROGRESSIONS, type FeelingProgression } from "../../lib/progressionCatalog";
import { transposeKey } from "../../lib/transpose";
import { chordSymbol } from "./fromProgression";

// The pins themselves (names on the song's metadata) live in pinnedNames.ts,
// apart from the catalog, so the song pages can read them without loading it.
export { PINNED_KEY, pinnedFromMetadata, togglePin } from "./pinnedNames";

/** The pinned progressions themselves, in pin order. A name the catalog no longer has drops out. */
export function resolvePinned(pinned: string[], catalog: FeelingProgression[] = PROGRESSIONS): FeelingProgression[] {
  const byName = new Map(catalog.map((p) => [p.name, p]));
  return pinned.map((n) => byName.get(n)).filter((p): p is FeelingProgression => !!p);
}

// Keys whose scale is spelled with flats, by tonic and mode.
const FLAT_MAJOR = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb"]);
const FLAT_MINOR = new Set(["D", "G", "C", "F", "Bb", "Eb"]);

const SEMI: Record<string, number> = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5,
  "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11,
};
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export interface ResolvedKey {
  tonic: string;
  mode: KeyMode;
}

/** A sheet's key ("G", "F#m", "Bb") after transposition, or null when it doesn't read as one. */
export function parseSongKey(key: string | null | undefined, transposeSteps = 0): ResolvedKey | null {
  const k = transposeKey((key ?? "").trim(), transposeSteps);
  const m = k.match(/^([A-G][b#]?)(m?)$/);
  if (!m || !(m[1] in SEMI)) return null;
  return { tonic: m[1], mode: m[2] ? "minor" : "major" };
}

/**
 * The capo fret that lets shapes in `shapes` sound in `sounding`: G with
 * capo 5 plays D shapes, so D shapes against a song in G want capo 5. Keys in
 * different modes compare through their relative major (E minor shapes play
 * the same notes as G). 0 means no capo.
 */
export function capoForShapes(sounding: ResolvedKey, shapes: ResolvedKey): number {
  const major = (k: ResolvedKey) => (SEMI[k.tonic] + (k.mode === "minor" ? 3 : 0)) % 12;
  return (major(sounding) - major(shapes) + 12) % 12;
}

/**
 * The key a progression is played in for this song. A progression in the
 * song's own mode takes its tonic; one in the other mode moves to the relative
 * key, so a minor loop in a song in C plays in A minor — the same seven notes,
 * which is what keeps it trying-out-able against the chords already written.
 * A song with no key reads as C major.
 */
export function keyForProgression(pattern: string, song: ResolvedKey | null): ResolvedKey {
  const base = song ?? { tonic: "C", mode: "major" as const };
  const mode = progressionKeyMode(pattern);
  if (mode === base.mode) return { tonic: base.tonic, mode };
  const shift = mode === "minor" ? 9 : 3;
  const semi = (SEMI[base.tonic] + shift) % 12;
  // Spell the relative tonic the way the song's own key would.
  const flats = base.tonic.includes("b") || (base.mode === "major" ? FLAT_MAJOR : FLAT_MINOR).has(base.tonic);
  return { tonic: (flats ? FLAT_NAMES : SHARP_NAMES)[semi], mode };
}

/** The twelve keys the panel's picker offers, spelled the way songs usually are. */
export const KEY_NOTES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;

/** Whether two note names are the same pitch ("C#" and "Db"). */
export const sameNote = (a: string, b: string): boolean => SEMI[a] !== undefined && SEMI[a] === SEMI[b];

/** How a key reads in the panel: "A minor", "Eb major". */
export const keyLabel = (k: ResolvedKey): string => `${k.tonic} ${k.mode}`;

/** A progression's chords as a song spells them, in the given key: ["C", "G", "Am", "F"]. */
export function chordsInKey(pattern: string, key: ResolvedKey): string[] {
  const flats = key.tonic.includes("b") || (key.mode === "major" ? FLAT_MAJOR : FLAT_MINOR).has(key.tonic);
  return parseRomanPattern(pattern).map((c) => chordSymbol(noteAtDegree(key.tonic, c.degree, flats), c.quality));
}

// ─── Searching by numerals ───────────────────────────────────────────────────

const NUMERAL_TOKEN = /^[b#]?[ivIV]*[°o]?$/;

/**
 * A search typed as numerals ("v-", "I–V–vi", "vi iv"), split into chords, or
 * null when it reads as words instead. The last chord is still being typed
 * unless the query ends on a separator. "o" stands in for ° since it is
 * easier to type.
 */
export function numeralQuery(query: string): { done: string[]; partial: string } | null {
  const q = query.trim();
  if (!q || !/[ivIV]/.test(q)) return null;
  const tokens = query.trimStart().split(/\s*[-–—]\s*|\s+/).map((t) => t.replace(/o$/, "°"));
  if (!tokens.every((t) => NUMERAL_TOKEN.test(t))) return null;
  const partial = tokens.pop() ?? "";
  return { done: tokens.filter((t) => t !== ""), partial };
}

/**
 * Whether a pattern starts with the numerals typed, case and all — "v-" finds
 * the progressions that open on a minor v, and nothing that opens on V or vi.
 * The chord still being typed only has to start the same way.
 */
export function startsWithNumerals(pattern: string, q: { done: string[]; partial: string }): boolean {
  const chords = pattern.split("–").map((c) => c.trim());
  if (q.done.some((c, i) => chords[i] !== c)) return false;
  if (!q.partial) return true;
  return chords[q.done.length]?.startsWith(q.partial) ?? false;
}
