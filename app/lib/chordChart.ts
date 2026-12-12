// Reading a chord typed into the Chord Chart's search ("Cmaj7", "F# m7",
// "Bb sus4", "c major 7") as a root and one of the chord types the chart has
// voicings for (TYPE_GROUPS in chordVoicings.ts).

import { flatNotes, sharpNotes } from "./chordShapes";
import type { ChordType } from "./chordVoicings";

/** Suffixes whose case matters: M is major, m is minor. */
const CASED: Record<string, ChordType> = {
  M: "Major",
  M7: "Maj7",
  M9: "Maj9",
  M13: "Maj13",
  mM7: "mMaj7",
};

const SUFFIXES: Record<string, ChordType> = {
  "": "Major",
  maj: "Major",
  major: "Major",
  m: "Minor",
  min: "Minor",
  minor: "Minor",
  "-": "Minor",
  maj7: "Maj7",
  ma7: "Maj7",
  major7: "Maj7",
  "Δ": "Maj7",
  "Δ7": "Maj7",
  "7": "7",
  dom7: "7",
  m7: "m7",
  min7: "m7",
  minor7: "m7",
  "-7": "m7",
  mmaj7: "mMaj7",
  "m(maj7)": "mMaj7",
  minmaj7: "mMaj7",
  minormajor7: "mMaj7",
  sus2: "Sus2",
  sus4: "Sus4",
  sus: "Sus4",
  add9: "Add9",
  "6": "6",
  maj6: "6",
  "9": "9",
  maj9: "Maj9",
  major9: "Maj9",
  "13": "13",
  maj13: "Maj13",
  major13: "Maj13",
  m6: "m6",
  min6: "m6",
  minor6: "m6",
  m9: "m9",
  min9: "m9",
  minor9: "m9",
  m11: "m11",
  min11: "m11",
  minor11: "m11",
};

/** The root and type a typed chord names, or null when it isn't one the chart knows. */
export function parseChartChord(raw: string): { note: string; type: ChordType } | null {
  const m = raw.trim().replace(/♯/g, "#").replace(/♭/g, "b").match(/^([A-Ga-g])\s*([#b]?)\s*(.*)$/);
  if (!m) return null;
  const note = m[1].toUpperCase() + m[2];
  if (!sharpNotes.includes(note) && !flatNotes.includes(note)) return null;
  const rest = m[3].replace(/\s+/g, "");
  const type = CASED[rest] ?? SUFFIXES[rest.toLowerCase()];
  return type ? { note, type } : null;
}
