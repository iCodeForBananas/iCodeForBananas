import { noteAtDegree, parseRomanPattern, progressionKeyMode, type ChordQuality } from "./chordProgressions";
import { keyPrefersFlats, parseKey } from "./harmony";
import type { FeelingProgression } from "./progressionCatalog";

/**
 * The pure parts of the home page's songwriting path: which progressions to
 * offer, what their chords are called in a key, how a written line carries
 * them, and the pitches to sound them with.
 */

export interface PathChord {
  roman: string;
  /** "Am", "F", "Bdim": a symbol the ChordPro grammar reads. */
  symbol: string;
  note: string;
  quality: ChordQuality;
}

const SUFFIX: Record<ChordQuality, string> = { Major: "", Minor: "m", Diminished: "dim" };

/**
 * Spelled the way the key writes them (C minor has Ab and Eb, not G# and D#)
 * unless flats are asked for outright.
 */
export function chordsInKey(pattern: string, root: string, preferFlats = false): PathChord[] {
  const key = parseKey(keyLabel(pattern, root));
  const useFlats = preferFlats || (key ? keyPrefersFlats(key) : false);
  return parseRomanPattern(pattern).map((c) => {
    const note = noteAtDegree(root, c.degree, useFlats);
    return { roman: c.roman, note, quality: c.quality, symbol: `${note}${SUFFIX[c.quality]}` };
  });
}

/** The key a progression reads in, written the way a song's key is ("A", "Am"). */
export const keyLabel = (pattern: string, root: string): string =>
  `${root}${progressionKeyMode(pattern) === "minor" ? "m" : ""}`;

/**
 * A few progressions for a feeling, popular ones first and then a stable
 * shuffle: the same seed gives the same picks, so "Shuffle" is a new seed and
 * a reload does not reshuffle under someone reading.
 */
export function pickProgressions(
  all: FeelingProgression[],
  feeling: string,
  seed: number,
  count = 3
): FeelingProgression[] {
  const pool = all.filter((p) => p.feeling === feeling);
  const rank = (name: string) => {
    let h = seed >>> 0;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 2654435761) >>> 0;
    return h;
  };
  return [...pool].sort((a, b) => rank(a.name) - rank(b.name)).slice(0, count);
}

const wordsOf = (line: string): string[] => line.trim().split(/\s+/).filter(Boolean);

/**
 * Where each chord sits on a line by default: the word index for each chord,
 * the first on the first word and the rest at evenly spaced words after it.
 * An index equal to the word count means "after the last word", which is
 * where the leftovers go on a line with fewer words than chords.
 */
export function defaultPlacement(wordCount: number, chordCount: number): number[] {
  const fit = Math.min(chordCount, wordCount);
  return Array.from({ length: chordCount }, (_, i) => (i < fit ? Math.floor((i * wordCount) / fit) : wordCount));
}

/**
 * Put one chord on another word. Chords are played in order, so the ones
 * before it never sit later than it and the ones after never sit earlier:
 * moving a chord past its neighbour takes the neighbour along.
 */
export function moveChord(placement: number[], chord: number, word: number): number[] {
  return placement.map((w, i) => (i === chord ? word : i < chord ? Math.min(w, word) : Math.max(w, word)));
}

/** A stored placement, if it still fits this line and these chords. */
export function validPlacement(placement: number[] | undefined, wordCount: number, chordCount: number): number[] | null {
  if (!placement || placement.length !== chordCount) return null;
  if (placement.some((w, i) => w < 0 || w > wordCount || (i > 0 && w < placement[i - 1]))) return null;
  return placement;
}

/**
 * One lyric line as ChordPro with its chords on the words the placement
 * names (the default spread when none is given). No chord is ever dropped.
 */
export function placeChords(line: string, chords: string[], placement?: number[]): string {
  const words = wordsOf(line);
  if (chords.length === 0) return words.join(" ");
  if (words.length === 0) return chords.map((c) => `[${c}]`).join(" ");
  const at = validPlacement(placement, words.length, chords.length) ?? defaultPlacement(words.length, chords.length);
  const on = (w: number) => chords.filter((_, i) => at[i] === w).map((c) => `[${c}]`);
  const out = words.map((w, i) => `${on(i).join("")}${w}`).join(" ");
  const rest = on(words.length).join(" ");
  return rest ? `${out} ${rest}` : out;
}

/** The written lines, trimmed, blank ones dropped. */
export const lyricLines = (lyrics: string): string[] =>
  lyrics.split("\n").map((l) => l.trim()).filter(Boolean);

/**
 * Every written line carries one pass of the progression. Placements are
 * kept by the line's own text, so they follow a line that is moved and reset
 * when its words change.
 */
export function verseText(lyrics: string, chords: string[], placements: Record<string, number[]> = {}): string {
  const lines = lyricLines(lyrics);
  if (lines.length === 0) return chords.map((c) => `[${c}]`).join(" ");
  return lines.map((l) => placeChords(l, chords, placements[l])).join("\n");
}

const PITCH: Record<string, number> = {
  C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6,
  G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11,
};
const SHAPE: Record<ChordQuality, number[]> = { Major: [0, 4, 7], Minor: [0, 3, 7], Diminished: [0, 3, 6] };

/**
 * MIDI notes for a strummed voicing: a bass note an octave down, then the
 * triad from the root between E3 and D#4 so every chord sits in one register.
 */
export function chordMidi(note: string, quality: ChordQuality): number[] {
  const pc = PITCH[note] ?? 0;
  const root = 52 + ((pc - 4 + 12) % 12);
  return [root - 12, ...SHAPE[quality].map((i) => root + i), root + 12];
}

/** Where a song is on the way out: being written, recorded, or done. */
export type Stage = "writing" | "recorded" | "finished";

export const STAGES: { id: Stage; label: string; blurb: string }[] = [
  { id: "writing", label: "Writing", blurb: "Words and chords taking shape." },
  { id: "recorded", label: "Recorded", blurb: "Has a take on this device." },
  { id: "finished", label: "Finished", blurb: "Done and out the door." },
];

export function stageOf(finished: boolean | undefined, takeCount: number): Stage {
  if (finished) return "finished";
  return takeCount > 0 ? "recorded" : "writing";
}

/** Songs grouped by stage, most recently touched first within each. */
export function pipeline<T extends { id: string; updated_at: string; metadata?: { finished?: boolean } | null }>(
  songs: T[],
  takeCounts: Record<string, number>
): Record<Stage, T[]> {
  const out: Record<Stage, T[]> = { writing: [], recorded: [], finished: [] };
  const sorted = [...songs].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  for (const s of sorted) out[stageOf(s.metadata?.finished, takeCounts[s.id] ?? 0)].push(s);
  return out;
}
