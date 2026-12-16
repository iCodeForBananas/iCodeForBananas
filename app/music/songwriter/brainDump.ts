// Voice mode's text side: where a spoken phrase lands in the song. Pure, so it
// can be tested without a microphone.

import { asSectionHeader } from "./songText";

/** The section spoken lines collect in, placed above the song's first section. */
export const DUMP_LABEL = "Brain Dump";

/** A phrase as a lyric line: trimmed, single-spaced, and starting with a capital. */
export function tidyPhrase(phrase: string): string {
  const text = phrase.replace(/\s+/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

/**
 * The song with `phrase` added as the last line of its Brain Dump section.
 * The section is made, above the first section (or at the end of a song that
 * has none), the first time something is said; the title, key and other
 * preamble lines above it stay where they are.
 */
export function addToBrainDump(text: string, phrase: string): string {
  const line = tidyPhrase(phrase);
  if (!line) return text;
  const lines = text.split("\n");

  const dumpAt = lines.findIndex((l) => asSectionHeader(l)?.toLowerCase() === DUMP_LABEL.toLowerCase());
  if (dumpAt >= 0) {
    // After the section's last non-blank line, so a blank line before the next section survives.
    let end = dumpAt + 1;
    while (end < lines.length && asSectionHeader(lines[end]) === null) end++;
    let last = end - 1;
    while (last > dumpAt && !lines[last].trim()) last--;
    lines.splice(last + 1, 0, line);
    return lines.join("\n");
  }

  const firstSection = lines.findIndex((l, i) => i > 0 && asSectionHeader(l) !== null);
  if (firstSection >= 0) {
    lines.splice(firstSection, 0, `[${DUMP_LABEL}]`, line, "");
    return lines.join("\n");
  }

  // No sections yet: after whatever is there, with a blank line between.
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  if (lines.length === 0) lines.push("Untitled");
  return [...lines, "", `[${DUMP_LABEL}]`, line].join("\n");
}

/** The parts of a song as the song view holds them: just what this needs. */
interface DumpSection {
  id: string;
  type: string;
  label: string;
  content: string;
  notes: string;
}

/**
 * The same, for a song held as sections (the song view's Edit lines): the
 * phrase goes at the end of the Brain Dump section, which is made as the
 * song's first section the first time something is said.
 */
export function addToBrainDumpSections<S extends DumpSection>(sections: S[], phrase: string, newId: () => string): S[] {
  const line = tidyPhrase(phrase);
  if (!line) return sections;
  const at = sections.findIndex((s) => s.label.trim().toLowerCase() === DUMP_LABEL.toLowerCase());
  if (at >= 0) {
    return sections.map((s, i) => {
      if (i !== at) return s;
      const content = (s.content ?? "").replace(/\s+$/, "");
      return { ...s, content: content ? `${content}\n${line}` : line };
    });
  }
  const dump = { id: newId(), type: "other", label: DUMP_LABEL, content: line, notes: "" } as S;
  return [dump, ...sections];
}
