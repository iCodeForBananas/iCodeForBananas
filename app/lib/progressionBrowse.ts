import { groupByFeeling, matchesProgression, type FeelingId, type FeelingProgression, type ProgressionFilter } from "./progressionCatalog";
import { parseRomanPattern, progressionKeyMode } from "./chordProgressions";

// ── Browsing the catalog: genre, length and popularity ──────────────────────
//
// The catalog files each progression under a feeling and a free-text style
// ("Pop Punk", "Rock / Video Game Score"). Browsing wants coarser handles:
// a handful of genres, how many chords it takes, and how familiar it is.

// ── Genre ──

/**
 * Broad genres, each matched against a progression's style. A style can land
 * in more than one ("Folk Rock" is both), and every style lands in at least
 * one (a test holds this as the catalog grows).
 */
export const GENRES = [
  { id: "pop", label: "Pop", match: /\bpop\b|motown|doo-wop|oldies|ballad|novelty|wedding/ },
  { id: "rock", label: "Rock", match: /\brock\b|rock and roll|krautrock|grunge|shoegaze|britpop|\bsurf\b|psych|rockabilly|glam|gothic/ },
  { id: "metal", label: "Metal", match: /metal|thrash|\bdoom\b|metalcore/ },
  { id: "punk", label: "Punk & Emo", match: /punk|\bemo\b/ },
  { id: "indie", label: "Indie & Alt", match: /indie|\balt\b|dream pop|bedroom|shoegaze|chamber pop|baroque pop/ },
  { id: "folk", label: "Folk & Acoustic", match: /folk|acoustic|singer-songwriter|celtic|lullaby|ukulele|bluegrass|klezmer|polka|chanson/ },
  { id: "country", label: "Country & Americana", match: /country|americana|bluegrass|southern gospel|western/ },
  { id: "blues", label: "Blues", match: /blues|boogie/ },
  { id: "jazz", label: "Jazz", match: /jazz|bebop|swing|bossa|lounge|ragtime|torch song|noir/ },
  { id: "soul", label: "Soul, R&B & Funk", match: /soul|r&b|funk|motown|disco|go-go/ },
  { id: "gospel", label: "Gospel & Worship", match: /gospel|worship|hymn|spiritual|devotional|chant|revival/ },
  { id: "electronic", label: "Electronic & Dance", match: /edm|house|trance|techno|synth|electro|dance|disco|vaporwave|industrial|darkwave|chillwave|trip-hop|pop build/ },
  { id: "ambient", label: "Ambient & Lo-fi", match: /ambient|new age|lo-fi|chillhop|chillwave/ },
  { id: "hiphop", label: "Hip-Hop", match: /hip hop|\btrap\b|boom bap|\brap\b|chillhop/ },
  { id: "latin", label: "Latin & World", match: /latin|bossa|salsa|bachata|tango|cumbia|bolero|flamenco|afro|highlife|calypso|reggaeton|middle eastern|world|celtic|klezmer|medieval/ },
  { id: "reggae", label: "Reggae & Ska", match: /reggae|\bska\b|\bdub\b|rocksteady|calypso/ },
  { id: "score", label: "Film & Game Score", match: /score|film|trailer|cinematic|cartoon|soundtrack|video game|horror|thriller/ },
  { id: "classical", label: "Classical & Choral", match: /classical|baroque|choral|chamber|waltz|march|brass|music hall|vaudeville|medieval/ },
] as const;

export type GenreId = (typeof GENRES)[number]["id"];

const genreCache = new Map<string, GenreId[]>();

/** The genres a style belongs to. */
const genresOfStyle = (style: string): GenreId[] => {
  let hit = genreCache.get(style);
  if (!hit) {
    const lower = style.toLowerCase();
    hit = GENRES.filter((g) => g.match.test(lower)).map((g) => g.id);
    genreCache.set(style, hit);
  }
  return hit;
};

/** The genres any of a progression's styles belong to. */
export const genresOf = (p: { style: string; styles?: string[] }): GenreId[] =>
  p.styles && p.styles.length > 1 ? [...new Set(p.styles.flatMap(genresOfStyle))] : genresOfStyle(p.style);

// ── Length ──

/** How many chords the pattern runs through before it repeats. */
export const chordCount = (p: Pick<FeelingProgression, "pattern">): number => p.pattern.split("–").length;

// ── Popularity ──

/**
 * The shortlist (the catalog's `popular` flag), most-used first. The order
 * follows how often each turns up in Hooktheory's song database, with the
 * genre staples it under-counts (blues, jazz, flamenco) placed by consensus.
 */
const HIT_ORDER = [
  "Four Chords",
  "Three Chords",
  "Sensitive Loop",
  "Fifties Changes",
  "Canon Sequence",
  "Twelve-Bar Blues",
  "Jazz Cadence",
  "Mixolydian Rock",
  "Andalusian Descent",
  "Minor Axis",
];

/** The chords most songs in each key are built from; anything else is borrowed or chromatic. */
const COMMON_CHORDS = {
  major: new Set(["I", "ii", "iii", "IV", "V", "vi"]),
  minor: new Set(["i", "iv", "V", "VI", "III", "VII"]),
};

const POPULARITY_TIERS = [
  { id: "hit", label: "Top hits", blurb: "The progressions behind most of popular music, and the same loops started on a different chord." },
  { id: "common", label: "Common", blurb: "Short loops built only from the key's everyday chords." },
  { id: "uncommon", label: "Uncommon", blurb: "Longer phrases, or a single borrowed chord for colour." },
  { id: "rare", label: "Rarely used", blurb: "Several borrowed or chromatic chords: distinctive, and rarely heard." },
] as const;

type PopularityTier = (typeof POPULARITY_TIERS)[number]["id"];

const isRotation = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.some((_, shift) => a.every((x, i) => x === b[(i + shift) % b.length]));

interface Popularity {
  tier: PopularityTier;
  /** Lower is more familiar; orders progressions within and across tiers. */
  score: number;
}

const popularityCache = new Map<string, Popularity>();
let hitPatterns: { rank: number; chords: string[] }[] | null = null;

/**
 * How familiar a progression is. The shortlist is ranked by HIT_ORDER, and a
 * progression that is one of those loops (or the same loop started elsewhere,
 * like vi–IV–I–V) ranks right behind it. Everything else is judged on its
 * chords: each one from outside the key's everyday set, and every extra bar
 * past four, makes it less familiar. An estimate from the chords, not a count
 * of songs.
 */
export const popularityOf = (p: FeelingProgression, catalog: FeelingProgression[]): Popularity => {
  const cached = popularityCache.get(p.name);
  if (cached) return cached;
  hitPatterns ??= catalog
    .filter((x) => x.popular)
    .map((x) => ({ rank: HIT_ORDER.indexOf(x.name) < 0 ? HIT_ORDER.length : HIT_ORDER.indexOf(x.name), chords: x.pattern.split("–") }));

  const chords = p.pattern.split("–");
  const ownRank = HIT_ORDER.indexOf(p.name);
  let result: Popularity;
  if (p.popular) {
    result = { tier: "hit", score: ownRank < 0 ? HIT_ORDER.length : ownRank };
  } else {
    const hit = hitPatterns.filter((h) => isRotation(h.chords, chords)).sort((a, b) => a.rank - b.rank)[0];
    if (hit) {
      // Behind the shortlist entry itself, ahead of the next one.
      result = { tier: "hit", score: hit.rank + 0.5 };
    } else {
      const common = COMMON_CHORDS[progressionKeyMode(p.pattern)];
      const borrowed = new Set(chords.filter((c) => !common.has(c))).size;
      const length = Math.max(0, chords.length - 4) * 0.25;
      const score = borrowed + length;
      const tier: PopularityTier = score === 0 ? "common" : score <= 1 ? "uncommon" : "rare";
      result = { tier, score: 100 + score };
    }
  }
  popularityCache.set(p.name, result);
  return result;
};

// ── Filtering, counting and grouping ──

interface BrowseFilter extends ProgressionFilter {
  genre?: GenreId | null;
  /** Exact number of chords in the pattern. */
  chords?: number | null;
}

const matchesBrowse = (p: FeelingProgression, f: BrowseFilter): boolean =>
  matchesProgression(p, f) &&
  (!f.genre || genresOf(p).includes(f.genre)) &&
  (!f.chords || chordCount(p) === f.chords);

export const filterBrowse = (list: FeelingProgression[], f: BrowseFilter): FeelingProgression[] =>
  list.filter((p) => matchesBrowse(p, f));

/** How many each option of one filter would show with the others as they are, so empty options can say so. */
export const countBy = <K extends string | number>(
  list: FeelingProgression[],
  f: BrowseFilter,
  keysOf: (p: FeelingProgression) => K[]
): Map<K, number> => {
  const counts = new Map<K, number>();
  for (const p of filterBrowse(list, f)) for (const k of keysOf(p)) counts.set(k, (counts.get(k) ?? 0) + 1);
  return counts;
};

export type SortOrder = "roman" | "feeling" | "popular" | "rare";

interface ListGroup {
  id: string;
  label: string;
  blurb: string;
  items: FeelingProgression[];
}

/**
 * The list as it shows: by Roman numerals (grouped by the chord it starts
 * on), by feeling (each running low energy to high), or by popularity in
 * tiers, most familiar first or last.
 */
export const groupProgressions = (
  list: FeelingProgression[],
  sort: SortOrder,
  catalog: FeelingProgression[],
  focus?: FeelingId | null
): ListGroup[] => {
  if (sort === "roman") return groupByNumerals(list);
  if (sort === "feeling") {
    return groupByFeeling(list, focus).map((g) => ({ id: g.feeling.id, label: g.feeling.label, blurb: g.feeling.blurb, items: g.items }));
  }
  const dir = sort === "popular" ? 1 : -1;
  const sorted = [...list].sort(
    (a, b) => dir * (popularityOf(a, catalog).score - popularityOf(b, catalog).score) || chordCount(a) - chordCount(b)
  );
  const tiers = sort === "popular" ? POPULARITY_TIERS : [...POPULARITY_TIERS].reverse();
  return tiers
    .map((t) => ({ id: t.id, label: t.label, blurb: t.blurb, items: sorted.filter((p) => popularityOf(p, catalog).tier === t.id) }))
    .filter((g) => g.items.length > 0);
};

// ── Roman numerals ──

/** What the chord a progression starts on does in the key, by semitones above the tonic. */
const DEGREE_ROLE: Record<number, string> = {
  0: "the tonic: starts at home",
  1: "the flat two, a half step above home",
  2: "the two, a step above home",
  3: "the flat three",
  4: "the three",
  5: "the four, the subdominant",
  6: "the sharp four",
  7: "the five, the dominant",
  8: "the flat six",
  9: "the six",
  10: "the flat seven",
  11: "the seven, the leading tone",
};

const QUALITY_ORDER = { Major: 0, Minor: 1, Diminished: 2 } as const;

/**
 * Each chord as a sortable pair: degree, then major before minor before
 * diminished. A chord held for several bars counts once, so a twelve-bar
 * blues (I–I–I–I–IV…) files with I–IV rather than ahead of every other loop.
 */
const numeralKey = (pattern: string): number[] =>
  parseRomanPattern(pattern)
    .filter((c, i, all) => i === 0 || c.roman !== all[i - 1].roman)
    .flatMap((c) => [c.degree, QUALITY_ORDER[c.quality]]);

const compareKeys = (a: number[], b: number[]): number => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

/**
 * One group per first chord, labelled by its numeral ("Starts on vi"), in
 * scale order from the tonic up. Inside a group the patterns read in the same
 * order chord by chord, so I–IV sits just before I–IV–V.
 */
export const groupByNumerals = (list: FeelingProgression[]): ListGroup[] => {
  const sorted = [...list].sort(
    (a, b) => compareKeys(numeralKey(a.pattern), numeralKey(b.pattern)) || chordCount(a) - chordCount(b)
  );
  const groups = new Map<string, ListGroup>();
  for (const p of sorted) {
    const first = parseRomanPattern(p.pattern)[0];
    let g = groups.get(first.roman);
    if (!g) {
      const kind = first.quality === "Major" ? "major" : first.quality === "Minor" ? "minor" : "diminished";
      g = { id: `roman-${first.roman}`, label: `Starts on ${first.roman}`, blurb: `Opens on ${DEGREE_ROLE[first.degree]}, as a ${kind} chord.`, items: [] };
      groups.set(first.roman, g);
    }
    g.items.push(p);
  }
  return [...groups.values()];
};
