import { sharpNotes, sharpToFlat, flatToSharp } from "./chordShapes";

// ── Roman numeral parsing ───────────────────────────────────────────────────
//
// Roman numerals are self-describing: uppercase = major, lowercase = minor,
// a trailing ° = diminished, and a leading b/# flats or sharps the degree.
// This holds for both major- and minor-key progressions (e.g. "i" in a minor
// key and "I" in a major key both resolve the same way), so a single parser
// covers every progression in the curated list below.

export type ChordQuality = "Major" | "Minor" | "Diminished";

export interface ProgressionChord {
  roman: string;
  degree: number; // semitones above the tonic
  quality: ChordQuality;
}

/**
 * Short-form songwriting themes Michael writes toward — a fixed set of clip
 * content angles, not a music-theory concept. Used below to tag which of the
 * "Most Popular" progressions suits which theme; see the note there for how
 * that mapping was made. "Seasonal mood songs" is deliberately not a tag: no
 * progression here reads as seasonal on its own, since that's about lyrical
 * timing rather than harmony — forcing one would be noise, not signal.
 */
export const THEME_TAGS = [
  "Situationship",
  "Anxiety",
  "Self-Worth",
  "Coming of Age",
  "Nostalgia",
  "Friday Night",
  "Yearning",
  "Hometown",
  "Family",
] as const;
export type ThemeTag = (typeof THEME_TAGS)[number];

export interface ProgressionDef {
  name: string;
  pattern: string;
  description: string;
  /** Well-known songs that use this exact progression (or a rotation of it). Only set on the "Most Popular" shortlist. */
  songs?: string[];
  /**
   * Which short-form themes this progression's feel suits — craft judgment
   * made while writing the shortlist below, not corpus data or research
   * findings. A progression can carry more than one theme; not every
   * progression carries one at all. Only set on the "Most Popular" shortlist.
   */
  themes?: ThemeTag[];
}

export interface ProgressionGroup {
  label: string;
  items: ProgressionDef[];
}

const ROMAN_BASE_DEGREE: Record<string, number> = {
  I: 0,
  II: 2,
  III: 4,
  IV: 5,
  V: 7,
  VI: 9,
  VII: 11,
};

// In a minor key, a bare III / VI / VII means the natural-minor degree — the
// flat third, sixth and seventh. In a major key the same numerals mean chords
// built on the major scale (the VI of I–VI–ii–V is A in C, not Ab). A numeral
// on its own can't say which, so the tonic decides: a lowercase i anywhere in
// the pattern means we are reading it in minor.
const MINOR_KEY_DEGREE: Record<string, number> = { III: 3, VI: 8, VII: 10 };

const parseRomanToken = (raw: string, minorKey: boolean): ProgressionChord => {
  const roman = raw.trim();
  let t = roman;

  let accidental = 0;
  if (t.startsWith("b")) {
    accidental = -1;
    t = t.slice(1);
  } else if (t.startsWith("#")) {
    accidental = 1;
    t = t.slice(1);
  }

  const diminished = t.endsWith("°");
  if (diminished) t = t.slice(0, -1);

  const isMajorCase = t === t.toUpperCase();
  const upper = t.toUpperCase();
  // An explicit accidental is already saying exactly which degree it wants, so
  // the minor reading only applies to the bare numeral.
  const base =
    minorKey && isMajorCase && accidental === 0 && upper in MINOR_KEY_DEGREE
      ? MINOR_KEY_DEGREE[upper]
      : ROMAN_BASE_DEGREE[upper] ?? 0;
  const degree = ((base + accidental) % 12 + 12) % 12;
  const quality: ChordQuality = diminished ? "Diminished" : isMajorCase ? "Major" : "Minor";

  return { roman, degree, quality };
};

/** A lowercase i tonic is what marks a pattern as minor-key. */
const isMinorKeyPattern = (tokens: string[]): boolean =>
  tokens.some((t) => t.trim().replace(/°$/, "") === "i");

export const parseRomanPattern = (pattern: string): ProgressionChord[] => {
  const tokens = pattern.split(/[–-]/);
  const minorKey = isMinorKeyPattern(tokens);
  return tokens.map((t) => parseRomanToken(t, minorKey));
};

export const noteAtDegree = (rootNote: string, degree: number, useFlats: boolean): string => {
  const canonical = flatToSharp[rootNote] ?? rootNote;
  const idx = (sharpNotes.indexOf(canonical) + degree + 12) % 12;
  const sharpName = sharpNotes[idx];
  return useFlats ? sharpToFlat[sharpName] ?? sharpName : sharpName;
};

export type KeyMode = "major" | "minor";

/** Whether a progression is read in a minor key: its tonic is a lowercase i. */
export const progressionKeyMode = (pattern: string): KeyMode =>
  isMinorKeyPattern(pattern.split(/[–-]/)) ? "minor" : "major";

/**
 * The key a chord type puts you in. Minor types (Minor, m7, mMaj7, m6, m9,
 * m11) mean a minor key; everything else, sus and add chords included, is
 * built on a major third and reads as major.
 */
export const keyModeForChordType = (chordType: string): KeyMode =>
  // Case matters: the minor types start with a lowercase m, Maj7/Maj9 with an uppercase M.
  chordType === "Minor" || chordType.startsWith("m") ? "minor" : "major";

/**
 * For each Chord Type setting, the type a progression's major chords take and
 * the type its minor chords take. Picking Maj7 in E major turns I–V–vi–IV
 * into EMaj7–BMaj7–C#m7–AMaj7: every chord gets the 7th, and each keeps the
 * major or minor third the key gives it. A type with no minor counterpart in
 * the shape library (Add9) leaves minor chords as plain triads.
 */
const PROGRESSION_TYPE_PAIRS: Record<string, { major: string; minor: string }> = {
  Major: { major: "Major", minor: "Minor" },
  Minor: { major: "Major", minor: "Minor" },
  Maj7: { major: "Maj7", minor: "m7" },
  "7": { major: "7", minor: "m7" },
  m7: { major: "Maj7", minor: "m7" },
  mMaj7: { major: "Maj7", minor: "mMaj7" },
  Sus2: { major: "Sus2", minor: "Sus2" },
  Sus4: { major: "Sus4", minor: "Sus4" },
  Add9: { major: "Add9", minor: "Minor" },
  "6": { major: "6", minor: "m6" },
  m6: { major: "6", minor: "m6" },
  "9": { major: "9", minor: "m9" },
  Maj9: { major: "Maj9", minor: "m9" },
  m9: { major: "Maj9", minor: "m9" },
  "13": { major: "13", minor: "m11" },
  Maj13: { major: "Maj13", minor: "m11" },
  m11: { major: "Maj9", minor: "m11" },
};

/** The chord type one chord of a progression is shown as, given the Chord Type setting. */
export const progressionChordType = (quality: ChordQuality, chordType: string): string => {
  if (quality === "Diminished") return "Diminished";
  const pair = PROGRESSION_TYPE_PAIRS[chordType] ?? PROGRESSION_TYPE_PAIRS.Major;
  return quality === "Major" ? pair.major : pair.minor;
};

/** Only the progressions that live in this key mode; groups left empty drop out. */
export const filterGroupsByKeyMode = (groups: ProgressionGroup[], mode: KeyMode): ProgressionGroup[] =>
  groups
    .map((g) => ({ ...g, items: g.items.filter((p) => progressionKeyMode(p.pattern) === mode) }))
    .filter((g) => g.items.length > 0);

// The progressions themselves live in progressionCatalog.ts, filed by feeling.
