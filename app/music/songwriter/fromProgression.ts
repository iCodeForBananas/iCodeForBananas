import type { Section } from "./shared";
import { defaultSectionsWithVerse } from "./defaultTemplate";

/**
 * The guitar tools name chord types for people ("Major", "Maj7", "Sus2");
 * a song needs them as chord symbols the ChordPro grammar reads ("", "maj7",
 * "sus2"). Anything missing here falls back to the type as written.
 */
const SUFFIX: Record<string, string> = {
  Major: "",
  Minor: "m",
  Diminished: "dim",
  Maj7: "maj7",
  "7": "7",
  m7: "m7",
  mMaj7: "mM7",
  Sus2: "sus2",
  Sus4: "sus4",
  Add9: "add9",
  "6": "6",
  "9": "9",
  Maj9: "maj9",
  "13": "13",
  Maj13: "maj13",
  m6: "m6",
  m9: "m9",
  m11: "m11",
};

/** One chord as a song writes it: "Am", "Cmaj7", or "E5" for a power chord. */
export function chordSymbol(note: string, type: string, power = false): string {
  return power ? `${note}5` : `${note}${SUFFIX[type] ?? type}`;
}

export interface ProgressionInput {
  name: string;
  /** Roman numerals, e.g. "I V vi IV". */
  pattern: string;
  rootNote: string;
  minor: boolean;
  chords: { note: string; type: string; power?: boolean }[];
}

/** The fields of a new lead sheet that start from a progression. */
export function songFromProgression(p: ProgressionInput): {
  title: string;
  key: string;
  general_notes: string;
  sections: Section[];
} {
  const line = p.chords.map((c) => `[${chordSymbol(c.note, c.type, c.power)}]`).join(" ");
  return {
    title: p.name,
    key: `${p.rootNote}${p.minor ? "m" : ""}`,
    general_notes: `From Progressions: ${p.name} (${p.pattern})`,
    sections: defaultSectionsWithVerse(line),
  };
}
