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
