// Bulk chord replace, shared by the Freeform editor and the song view's toolbar.

import { asSectionHeader, isChordName } from "./songText";

/**
 * Every inline [X] that reads as a chord, with how often it appears. Section
 * headers ([Chorus]) are skipped so they can never be renamed by a replace.
 */
export function collectChords(text: string): { chord: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const line of text.split("\n")) {
    if (asSectionHeader(line) !== null) continue;
    for (const m of line.matchAll(/\[([^\[\]]*)\]/g)) {
      const inner = m[1].trim();
      if (!isChordName(inner)) continue;
      counts.set(inner, (counts.get(inner) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([chord, count]) => ({ chord, count }))
    .sort((a, b) => a.chord.localeCompare(b.chord));
}

/** Every [from] in the text made [to], leaving section headers alone. */
export function replaceChord(text: string, from: string, to: string): string {
  return text
    .split("\n")
    .map((line) => {
      if (asSectionHeader(line) !== null) return line;
      return line.replace(/\[([^\[\]]*)\]/g, (full, inner) => (inner.trim() === from ? `[${to}]` : full));
    })
    .join("\n");
}

/** The chord a "Replace with" field asks for: brackets and spaces dropped. */
export const cleanChord = (typed: string) => typed.trim().replace(/^\[|\]$/g, "").trim();
