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

/**
 * One lyric line with the progression spread across it as ChordPro: the
 * first chord on the first word, the rest at evenly spaced words after it.
 * A line with fewer words than chords puts the leftovers at the end, so no
 * chord is ever dropped.
 */
export function placeChords(line: string, chords: string[]): string {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (chords.length === 0) return words.join(" ");
  if (words.length === 0) return chords.map((c) => `[${c}]`).join(" ");
  const at = new Map<number, string[]>();
  const fit = Math.min(chords.length, words.length);
  for (let i = 0; i < fit; i++) {
    const w = Math.floor((i * words.length) / fit);
    at.set(w, [...(at.get(w) ?? []), chords[i]]);
  }
  const out = words.map((w, i) => `${(at.get(i) ?? []).map((c) => `[${c}]`).join("")}${w}`).join(" ");
  const rest = chords.slice(fit).map((c) => `[${c}]`).join(" ");
  return rest ? `${out} ${rest}` : out;
}

/** Every written line carries one pass of the progression. */
export function verseText(lyrics: string, chords: string[]): string {
  const lines = lyrics.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return chords.map((c) => `[${c}]`).join(" ");
  return lines.map((l) => placeChords(l, chords)).join("\n");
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
