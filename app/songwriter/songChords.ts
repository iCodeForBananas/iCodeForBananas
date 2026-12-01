import type { Song } from "@/app/lib/chordPro";
import { resolveChordShape, sharpNotes, type ChordShape } from "@/app/lib/chordShapes";
import { formatChord, parseChord, parseKey, transposeChord, transposeKey } from "@/app/lib/harmony";

/**
 * A chord symbol's quality as the shape library names its types. Symbols the
 * library has no shape for (altered and unusual chords) are simply absent.
 */
const TYPE_BY_QUALITY: Record<string, string> = {
  "": "Major",
  maj: "Major",
  M: "Major",
  m: "Minor",
  min: "Minor",
  "7": "7",
  maj7: "Maj7",
  M7: "Maj7",
  "Δ": "Maj7",
  m7: "m7",
  min7: "m7",
  mM7: "mMaj7",
  mmaj7: "mMaj7",
  sus2: "Sus2",
  sus4: "Sus4",
  sus: "Sus4",
  add9: "Add9",
  "6": "6",
  m6: "m6",
  "9": "9",
  maj9: "Maj9",
  m9: "m9",
  "13": "13",
  maj13: "Maj13",
  m11: "m11",
};

/** Sharps where the notes of an [A, A#, …] array start at A. */
const PC_TO_SHARP = (pc: number): string => sharpNotes[(pc + 3) % 12];

export interface UsedChord {
  /** As it reads on the sheet, after any transposition: "F#m7", "G/B". */
  symbol: string;
  /** The shape to draw, in standard tuning, or null when the library has none. */
  shape: ChordShape | null;
}

/**
 * Every different chord a song uses, in the order each first appears, as it
 * reads after transposing by `semitones`. A slash chord is drawn as the chord
 * above its bass note, which is how a guitarist reaches for it first.
 */
export function songChords(song: Song, semitones = 0): UsedChord[] {
  const written = song.meta.key ? parseKey(song.meta.key) : null;
  const key = written ? transposeKey(written, semitones) : null;
  const seen = new Map<string, UsedChord>();
  for (const section of song.sections) {
    for (const line of section.lines) {
      if (line.kind !== "lyric") continue;
      for (const seg of line.segments) {
        if (!seg.chord) continue;
        const parsed = parseChord(seg.chord);
        if (!parsed) continue;
        const chord = transposeChord(parsed, semitones);
        const symbol = formatChord(chord, key);
        if (seen.has(symbol)) continue;
        const type = TYPE_BY_QUALITY[chord.quality];
        seen.set(symbol, {
          symbol,
          shape: type ? resolveChordShape(PC_TO_SHARP(chord.rootPitchClass), type) : null,
        });
      }
    }
  }
  return [...seen.values()];
}
