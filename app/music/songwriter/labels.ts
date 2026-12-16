/**
 * A song's labels: short free-form tags saying where it stands ("demo
 * recorded", "needs bridge", "pitching"). They are typed and stored as one
 * comma-separated string on the sheet's metadata, which is also how the MCP
 * server hands them to an assistant.
 */

/** Longest label kept; anything past it is a sentence, not a label. */
const MAX_LABEL_LENGTH = 40;

/**
 * The labels in a comma-separated string, in the order typed. Blank entries
 * go, runs of spaces collapse, and a label repeated in another case is kept
 * once, as first written. Anything that is not a string holds no labels.
 */
export function parseLabels(value: unknown): string[] {
  if (typeof value !== "string") return [];
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const part of value.split(",")) {
    const label = part.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_LENGTH).trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  return labels;
}

/** The stored form of whatever was typed: clean labels joined by ", ". */
export const normalizeLabels = (value: unknown): string => parseLabels(value).join(", ");

/** The labels on a sheet's metadata, which may be missing or any shape. */
export const labelsOf = (metadata: unknown): string[] =>
  parseLabels((metadata as { labels?: unknown } | null | undefined)?.labels);

/** Whether a song carries a label, ignoring case. */
export const hasLabel = (metadata: unknown, label: string): boolean => {
  const wanted = label.replace(/\s+/g, " ").trim().toLowerCase();
  return labelsOf(metadata).some((l) => l.toLowerCase() === wanted);
};

/**
 * Every label in use across a set of songs, once each (as first spelled),
 * in alphabetical order: the library's filter row and the dialog's suggestions.
 */
export function allLabels(songs: { metadata?: unknown }[]): string[] {
  const seen = new Map<string, string>();
  for (const song of songs) {
    for (const label of labelsOf(song.metadata)) {
      const key = label.toLowerCase();
      if (!seen.has(key)) seen.set(key, label);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }));
}

/** The line as typed, split at its last comma: what is settled, and the label still being typed. */
function splitTyping(text: string): { settled: string; typing: string } {
  const cut = text.lastIndexOf(",");
  return { settled: cut < 0 ? "" : text.slice(0, cut), typing: text.slice(cut + 1) };
}

/**
 * Labels already in use that fit what is being typed after the last comma:
 * every unused one when nothing is typed yet, otherwise those containing the
 * fragment. One already on the line, or typed out in full, is not offered.
 */
export function suggestLabels(text: string, known: string[], limit = 8): string[] {
  const { settled, typing } = splitTyping(text);
  const fragment = typing.replace(/\s+/g, " ").trim().toLowerCase();
  const taken = new Set(parseLabels(settled).map((l) => l.toLowerCase()));
  return known
    .filter((label) => {
      const key = label.toLowerCase();
      return !taken.has(key) && key !== fragment && key.includes(fragment);
    })
    .slice(0, limit);
}

/** The line with the label being typed replaced by a chosen one, ready for the next. */
export function completeLabel(text: string, label: string): string {
  const settled = parseLabels(splitTyping(text).settled);
  return `${[...settled, label].join(", ")}, `;
}
