// Keeping a moved chord spaced like a word: one space either side of it, none
// at the start or end of a line, and the gap it leaves closed back up to one.
// A chord dropped inside a word (a letter on each side) stays put in it, so it
// can still sit on a syllable.

const isSpace = (c: string | undefined) => c === " " || c === "\t";

/** The run of spaces around `start`..`end`, and whether each side meets a line edge. */
function gap(text: string, start: number, end: number) {
  let l = start;
  while (l > 0 && isSpace(text[l - 1])) l--;
  let r = end;
  while (r < text.length && isSpace(text[r])) r++;
  const atStart = l === 0 || text[l - 1] === "\n";
  const atEnd = r === text.length || text[r] === "\n";
  return { l, r, atStart, atEnd };
}

/**
 * `text` with the chord at `start`..`end` taken out and the spaces it sat
 * between closed up to one (or none, at a line's start or end). `map` carries
 * an offset in `text` over to the result.
 */
export function removeChordSpaced(text: string, start: number, end: number): { text: string; map: (pos: number) => number } {
  const { l, r, atStart, atEnd } = gap(text, start, end);
  const spaced = l < start || r > end;
  const join = spaced && !atStart && !atEnd ? " " : "";
  const out = text.slice(0, l) + join + text.slice(r);
  const map = (pos: number) => {
    if (pos <= l) return pos;
    if (pos >= r) return pos - (r - l) + join.length;
    return pos < start ? l : l + join.length;
  };
  return { text: out, map };
}

/**
 * `text` with `token` put in at `at`, a single space either side of it unless
 * that side is the start or end of the line. Dropped between two letters it
 * goes in as is. `caret` is just after the chord.
 */
export function insertChordSpaced(text: string, at: number, token: string): { text: string; caret: number } {
  const { l, r, atStart, atEnd } = gap(text, at, at);
  const inWord = l === at && r === at && !atStart && !atEnd && text[at - 1] !== "]" && text[at] !== "[";
  if (inWord) return { text: text.slice(0, at) + token + text.slice(at), caret: at + token.length };
  const before = atStart ? "" : " ";
  const after = atEnd ? "" : " ";
  return {
    text: text.slice(0, l) + before + token + after + text.slice(r),
    caret: l + before.length + token.length,
  };
}

/** `text` with a chord moved from `start`..`end` to `at` (an offset in `text`), spaced like a word. */
export function moveChordSpaced(text: string, start: number, end: number, at: number): { text: string; caret: number } {
  const token = text.slice(start, end);
  const removed = removeChordSpaced(text, start, end);
  return insertChordSpaced(removed.text, removed.map(at), token);
}
