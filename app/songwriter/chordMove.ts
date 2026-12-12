// Moving a chord from one line of the song to another, in Edit lines.
//
// The sheet shows each line as it reads, not as it's stored: cue tags like
// [drum] and @0:12 markers are left out, runs of spaces close up, and the
// chords may be transposed. So a press and a drop are read off what's shown
// (which [..] it was, how many lyric characters come before the drop) and
// mapped back onto the stored line here.

import { stripCueMarkers } from "./cues";
import { stripTimeMarker } from "./timing";

const BRACKETS = /\[[^\[\]\n]*\]/g;

/** A [..] the sheet would draw as a chord: every bracket but a cue tag. */
function shownBrackets(line: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const m of line.matchAll(BRACKETS)) {
    if (stripCueMarkers(m[0]) === "") continue;
    const start = m.index ?? 0;
    out.push({ start, end: start + m[0].length });
  }
  return out;
}

/** Where, in the stored line, the `index`th chord the sheet shows for it is. */
export function shownChordSpan(line: string, index: number): { start: number; end: number } | null {
  return shownBrackets(line)[index] ?? null;
}

/**
 * Where a drop lands in the stored line, read off the line as shown.
 *
 * `shownLyric` is the shown line's text without its chords, `lyricBefore` how
 * many of those characters come before the drop, and `chordsBefore` how many
 * chords sit between the last of them and the drop (so a drop in front of a
 * line's first chord lands in front of it, not after it).
 */
export function storedDropOffset(line: string, shownLyric: string, lyricBefore: number, chordsBefore: number): number {
  // The stored line's own lyric characters, and where each one is.
  const lyric: number[] = [];
  let inBracket = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "[") inBracket = true;
    else if (ch === "]" && inBracket) inBracket = false;
    else if (!inBracket) lyric.push(i);
  }
  // What's shown only ever leaves characters out, so its lyric is a
  // subsequence of the stored one: match it up, left to right.
  let at = 0;
  // An @0:12 marker opens the line and isn't shown: nothing goes in front of it.
  let base = line.length - stripTimeMarker(line).length;
  for (let k = 0; k < lyricBefore && k < shownLyric.length; k++) {
    while (at < lyric.length && line[lyric[at]] !== shownLyric[k]) at++;
    if (at >= lyric.length) return line.length;
    base = lyric[at] + 1;
    at++;
  }
  // Spaces the sheet closed up: a drop after the one it shows goes after them all.
  if (lyricBefore > 0 && /\s/.test(shownLyric[lyricBefore - 1] ?? "") && !/\s/.test(shownLyric[lyricBefore] ?? "x")) {
    while (base < line.length && /\s/.test(line[base])) base++;
  }
  // Then past as many shown chords as the drop came after (cue tags don't count).
  const brackets = shownBrackets(line).filter((b) => b.start >= base);
  let pos = base;
  for (let n = 0; n < chordsBefore && n < brackets.length; n++) pos = brackets[n].end;
  return pos;
}

/** One line of the song, by section and line index. */
export interface ChordLinePos {
  sectionIndex: number;
  lineIndex: number;
}

/**
 * Every section's text with a chord moved: taken out of `from` (the `index`th
 * chord shown on it) and put in at `to`, `offsetIn` giving where in the target
 * line once it is read (from the target as it stands after the chord left, when
 * both are the same line). Null when the chord isn't there, or doesn't move.
 */
export function moveChordBetweenLines(
  contents: string[],
  from: ChordLinePos,
  index: number,
  to: ChordLinePos,
  offsetIn: (line: string) => number,
): string[] | null {
  const lines = contents.map((c) => c.split("\n"));
  const source = lines[from.sectionIndex]?.[from.lineIndex];
  if (source === undefined || lines[to.sectionIndex]?.[to.lineIndex] === undefined) return null;
  const span = shownChordSpan(source, index);
  if (!span) return null;
  const token = source.slice(span.start, span.end);
  const same = from.sectionIndex === to.sectionIndex && from.lineIndex === to.lineIndex;
  if (same) {
    // Read the drop off the line with the chord still in it, then take it out.
    const at = offsetIn(source);
    if (at >= span.start && at <= span.end) return null;
    const without = source.slice(0, span.start) + source.slice(span.end);
    const p = at > span.end ? at - token.length : at;
    lines[from.sectionIndex][from.lineIndex] = without.slice(0, p) + token + without.slice(p);
  } else {
    lines[from.sectionIndex][from.lineIndex] = source.slice(0, span.start) + source.slice(span.end);
    const target = lines[to.sectionIndex][to.lineIndex];
    const p = Math.max(0, Math.min(target.length, offsetIn(target)));
    lines[to.sectionIndex][to.lineIndex] = target.slice(0, p) + token + target.slice(p);
  }
  return lines.map((l) => l.join("\n"));
}

/**
 * Every section's text with a chord that was dragged out of the line open for
 * typing: that line becomes `sourceText` (what was typed, less the chord) and
 * the chord goes into `to`. Null when either line isn't there.
 */
export function placeChordFromText(
  contents: string[],
  from: ChordLinePos,
  sourceText: string,
  token: string,
  to: ChordLinePos,
  offsetIn: (line: string) => number,
): string[] | null {
  const lines = contents.map((c) => c.split("\n"));
  if (lines[from.sectionIndex]?.[from.lineIndex] === undefined) return null;
  if (lines[to.sectionIndex]?.[to.lineIndex] === undefined) return null;
  lines[from.sectionIndex][from.lineIndex] = sourceText;
  const target = lines[to.sectionIndex][to.lineIndex];
  const p = Math.max(0, Math.min(target.length, offsetIn(target)));
  lines[to.sectionIndex][to.lineIndex] = target.slice(0, p) + token + target.slice(p);
  return lines.map((l) => l.join("\n"));
}
