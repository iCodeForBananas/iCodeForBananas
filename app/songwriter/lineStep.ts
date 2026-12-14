/** Where a line sits on the sheet: its section, and its line within it. */
export interface LineAt {
  sectionIndex: number;
  lineIndex: number;
}

/**
 * The line above or below `from`, for the arrow keys in edit mode. Crosses
 * into the next or previous section; null past the first or last line.
 *
 * `removed` says the line being left was emptied, so it's about to be taken
 * out and whatever was under it moves up into its place.
 */
export function stepLine(contents: string[], from: LineAt, dir: 1 | -1, removed = false): LineAt | null {
  const counts = contents.map((c, i) => {
    const n = (c ?? "").split("\n").length;
    return removed && i === from.sectionIndex ? Math.max(1, n - 1) : n;
  });
  let s = from.sectionIndex;
  let i = dir === 1 ? (removed ? from.lineIndex : from.lineIndex + 1) : from.lineIndex - 1;
  while (s < counts.length && i >= counts[s]) {
    s += 1;
    i = 0;
  }
  if (s >= counts.length) return null;
  while (i < 0) {
    s -= 1;
    if (s < 0) return null;
    i = counts[s] - 1;
  }
  return { sectionIndex: s, lineIndex: i };
}
