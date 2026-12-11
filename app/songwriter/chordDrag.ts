// Moving an inline chord to another place in the song by dragging it.
//
// Edit lines is one piece of plain text, chords written inline as [G]. These
// are the text half of a drag: which [X] tokens are chords (a section header
// like [Chorus] is not), and what the text reads like once one has moved.

import { asSectionHeader, isChordName } from "./songText";

/** An inline chord in the text: its [..] runs from `start` up to `end`. */
export interface ChordSpan {
  start: number;
  end: number;
  chord: string;
}

const BRACKETS = /\[([^\[\]\n]*)\]/g;

/** Every inline chord in the text, in order. Section headers are skipped. */
export function chordSpans(text: string): ChordSpan[] {
  const out: ChordSpan[] = [];
  let lineStart = 0;
  for (const line of text.split("\n")) {
    if (asSectionHeader(line) === null) {
      for (const m of line.matchAll(BRACKETS)) {
        const inner = m[1].trim();
        if (!isChordName(inner)) continue;
        const start = lineStart + (m.index ?? 0);
        out.push({ start, end: start + m[0].length, chord: inner });
      }
    }
    lineStart += line.length + 1;
  }
  return out;
}

/** The chord whose [..] covers the caret position `offset` (either edge counts), or null. */
export function chordSpanAt(text: string, offset: number): ChordSpan | null {
  return chordSpans(text).find((s) => offset >= s.start && offset <= s.end) ?? null;
}

/** Where a drop at `offset` lands: never inside another [..], which moves it to just after that one. */
export function dropOffset(text: string, offset: number): number {
  for (const m of text.matchAll(BRACKETS)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (offset > start && offset < end) return end;
  }
  return Math.max(0, Math.min(text.length, offset));
}

/**
 * The text with the chord at `span` moved to caret position `to` (in the text
 * as it is before the move), and where the caret goes: just after the chord.
 * Dropping it on itself is no move, and gives null.
 */
export function moveChord(text: string, span: ChordSpan, to: number): { text: string; caret: number } | null {
  const at = dropOffset(text, to);
  if (at >= span.start && at <= span.end) return null;
  const token = text.slice(span.start, span.end);
  const without = text.slice(0, span.start) + text.slice(span.end);
  const p = at > span.end ? at - token.length : at;
  return { text: without.slice(0, p) + token + without.slice(p), caret: p + token.length };
}
