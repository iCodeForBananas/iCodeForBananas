import type { Section, SectionType } from "./shared";

/**
 * The parts a blank song starts with, in order. A new song opens with this
 * skeleton already laid out, so writing starts by filling a part in rather
 * than by naming one.
 */
const DEFAULT_TEMPLATE: readonly (readonly [SectionType, string])[] = [
  ["intro", "INTRO"],
  ["chorus", "CHORUS"],
  ["verse", "VERSE 1"],
  ["chorus", "CHORUS"],
  ["verse", "VERSE 2"],
  ["chorus", "CHORUS"],
  ["bridge", "BRIDGE"],
  ["chorus", "CHORUS"],
  ["chorus", "CHORUS"],
  ["outro", "OUTRO"],
];

/** Fresh, empty sections for a new song, each with its own id. */
export function defaultSections(): Section[] {
  return DEFAULT_TEMPLATE.map(([type, label]) => ({
    id: crypto.randomUUID(),
    type,
    label,
    content: "",
    notes: "",
  }));
}

/**
 * The default template with its first verse already written: how a song that
 * starts from something (a progression, a first set of lines) opens.
 */
export function defaultSectionsWithVerse(content: string): Section[] {
  const sections = defaultSections();
  const verse = sections.find((s) => s.type === "verse");
  if (verse) verse.content = content;
  return sections;
}
