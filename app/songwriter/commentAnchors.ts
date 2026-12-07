/**
 * Comments anchored to a line of a song: where a comment points, and finding
 * that line again after the song has been edited.
 *
 * A comment keeps the line's text as it read when it was written, and the
 * section and line positions it was at. Text is the better guide (lines move
 * when a verse is added above them; section ids can be replaced when the song
 * is rewritten in Freeform), so the line is looked for by its text first and
 * by its position last. A song repeats itself, so when the same line appears
 * twice the one nearest to where the comment was is taken.
 */

import { stripTimeMarker } from "./timing";

export interface CommentAnchor {
  section_id: string | null;
  section_index: number | null;
  line_index: number | null;
  line_text: string | null;
  quote: string | null;
}

export interface SongComment extends CommentAnchor {
  id: string;
  user_id: string;
  author_name: string | null;
  body: string;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}

/** What a comment is placed against: a section's id and its text. */
export interface AnchorSection {
  id: string;
  content: string;
}

export type Placement =
  /** On a line of the song. `changed`: the line no longer reads as it did. */
  | { kind: "line"; sectionIndex: number; lineIndex: number; changed: boolean }
  /** About the song as a whole; `orphaned` when its line can't be found. */
  | { kind: "general"; orphaned: boolean };

export const MAX_QUOTE = 500;

const linesOf = (section: AnchorSection) => (section.content ?? "").split("\n");

/**
 * What a line says, without its chords, cue markers and timing: the part a
 * chord change leaves alone and the part a reader selects.
 */
export function lyricOf(line: string): string {
  return stripTimeMarker(line)
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\{[^}]*\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

/** Selected text, made fit to keep: one line of spaces, and not too long. */
export function cleanQuote(selected: string): string | null {
  const text = squash(selected);
  if (!text) return null;
  return text.length > MAX_QUOTE ? `${text.slice(0, MAX_QUOTE - 1)}…` : text;
}

/** The anchor for a line of the song as it is now. */
export function anchorFor(
  sections: AnchorSection[],
  sectionIndex: number,
  lineIndex: number,
  quote: string | null = null,
): CommentAnchor {
  const section = sections[sectionIndex];
  return {
    section_id: section?.id ?? null,
    section_index: sectionIndex,
    line_index: lineIndex,
    line_text: section ? (linesOf(section)[lineIndex] ?? null) : null,
    quote: quote ? cleanQuote(quote) : null,
  };
}

type Pos = { sectionIndex: number; lineIndex: number };

/**
 * Of the lines that match, the one nearest to where the comment was: in the
 * same section if it is still there, then the nearest section, then the
 * nearest line.
 */
function nearest(anchor: CommentAnchor, sections: AnchorSection[], matches: Pos[]): Pos | null {
  if (matches.length === 0) return null;
  const sIdx = anchor.section_index ?? 0;
  const lIdx = anchor.line_index ?? 0;
  const cost = (p: Pos): [number, number, number] => [
    anchor.section_id && sections[p.sectionIndex].id === anchor.section_id ? 0 : 1,
    Math.abs(p.sectionIndex - sIdx),
    Math.abs(p.lineIndex - lIdx),
  ];
  let best = matches[0];
  let bestCost = cost(best);
  for (const p of matches.slice(1)) {
    const c = cost(p);
    if (c[0] < bestCost[0] || (c[0] === bestCost[0] && (c[1] < bestCost[1] || (c[1] === bestCost[1] && c[2] < bestCost[2])))) {
      best = p;
      bestCost = c;
    }
  }
  return best;
}

function findLines(sections: AnchorSection[], test: (line: string) => boolean): Pos[] {
  const found: Pos[] = [];
  sections.forEach((section, sectionIndex) =>
    linesOf(section).forEach((line, lineIndex) => {
      if (line.trim() !== "" && test(line)) found.push({ sectionIndex, lineIndex });
    }),
  );
  return found;
}

/** Where a comment belongs in the song as it reads now. */
export function locate(anchor: CommentAnchor, sections: AnchorSection[]): Placement {
  if (anchor.line_index === null || anchor.line_index === undefined) return { kind: "general", orphaned: false };

  const at = (p: Pos | null, changed: boolean): Placement | null =>
    p ? { kind: "line", sectionIndex: p.sectionIndex, lineIndex: p.lineIndex, changed } : null;

  const text = anchor.line_text ?? "";
  if (text.trim()) {
    // The same line, word for word and chord for chord.
    const exact = at(nearest(anchor, sections, findLines(sections, (l) => l === text)), false);
    if (exact) return exact;
    // The same words; the chords or the timing moved.
    const words = lyricOf(text);
    if (words) {
      const same = at(nearest(anchor, sections, findLines(sections, (l) => lyricOf(l) === words)), true);
      if (same) return same;
    }
  }

  // The words the commenter picked out, still somewhere in a line.
  const quote = squash(anchor.quote ?? "");
  if (quote.length >= 3) {
    const quoted = at(
      nearest(anchor, sections, findLines(sections, (l) => squash(l).includes(quote) || lyricOf(l).includes(quote))),
      true,
    );
    if (quoted) return quoted;
  }

  // Where it was: its section (by id, else by position), its line number.
  const sectionIndex = anchor.section_id ? sections.findIndex((s) => s.id === anchor.section_id) : -1;
  const sIdx = sectionIndex >= 0 ? sectionIndex : (anchor.section_index ?? -1);
  const section = sections[sIdx];
  const line = section ? linesOf(section)[anchor.line_index] : undefined;
  if (line !== undefined && line.trim() !== "") {
    return { kind: "line", sectionIndex: sIdx, lineIndex: anchor.line_index, changed: line !== text };
  }
  return { kind: "general", orphaned: true };
}

export const lineKey = (sectionIndex: number, lineIndex: number) => `${sectionIndex}:${lineIndex}`;

export const isResolved = (comment: Pick<SongComment, "resolved_at">) => !!comment.resolved_at;

export interface PlacedComment {
  comment: SongComment;
  placement: Placement;
}

export interface CommentLayout {
  /** Comments on each line, by lineKey, oldest first. */
  byLine: Map<string, PlacedComment[]>;
  /** About the song as a whole, or whose line is gone; oldest first. */
  general: PlacedComment[];
  open: number;
  resolved: number;
}

/** Every comment placed in the song, leaving resolved ones out unless asked. */
export function layoutComments(
  comments: SongComment[],
  sections: AnchorSection[],
  { showResolved = false }: { showResolved?: boolean } = {},
): CommentLayout {
  const byLine = new Map<string, PlacedComment[]>();
  const general: PlacedComment[] = [];
  let open = 0;
  let resolved = 0;
  const sorted = [...comments].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const comment of sorted) {
    if (isResolved(comment)) resolved++;
    else open++;
    if (isResolved(comment) && !showResolved) continue;
    const placement = locate(comment, sections);
    const placed = { comment, placement };
    if (placement.kind === "line") {
      const key = lineKey(placement.sectionIndex, placement.lineIndex);
      byLine.set(key, [...(byLine.get(key) ?? []), placed]);
    } else {
      general.push(placed);
    }
  }
  return { byLine, general, open, resolved };
}

/** May this person resolve, reopen or delete the comment? Its author and the song's owner may. */
export const canManage = (comment: Pick<SongComment, "user_id">, userId: string | null | undefined, ownerId: string | null | undefined) =>
  !!userId && (comment.user_id === userId || ownerId === userId);
