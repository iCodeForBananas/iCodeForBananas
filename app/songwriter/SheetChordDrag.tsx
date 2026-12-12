"use client";

// Dragging a chord across the whole sheet in Edit lines: press on a chord on
// any line, move, and let go on any other line (or the same one). What's on
// screen is read here; chordMove.ts maps it back onto the stored text.

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSongbookPortal } from "./portal";

/** A line of the sheet, by section and line index. */
export interface SheetLinePos {
  sectionIndex: number;
  lineIndex: number;
}

/** Where a chord was dropped, read off the line as the sheet shows it. */
export interface LineDrop {
  pos: SheetLinePos;
  /** The shown line's text, chords left out. */
  lyric: string;
  /** How many of those characters come before the drop. */
  lyricBefore: number;
  /** How many chords sit between the last of them and the drop. */
  chordsBefore: number;
  /** Where to draw the bar that shows it. */
  marker: { left: number; top: number; height: number };
}

/** The attribute a sheet row carries in edit mode: "section:line". */
export const LINE_POS_ATTR = "data-line-pos";

const DRAG_PX = 4;

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  const r = d.caretRangeFromPoint?.(x, y);
  return r ? { node: r.startContainer, offset: r.startOffset } : null;
}

function rectAt(node: Node, offset: number) {
  const r = document.createRange();
  r.setStart(node, offset);
  r.setEnd(node, offset);
  return r.getBoundingClientRect();
}

/** The line under a point, and where on it, or null when it's not over a line. */
export function readLineDrop(x: number, y: number): LineDrop | null {
  const row = document
    .elementsFromPoint(x, y)
    .map((el) => el.closest<HTMLElement>(`[${LINE_POS_ATTR}]`))
    .find(Boolean);
  if (!row) return null;
  const [sectionIndex, lineIndex] = (row.getAttribute(LINE_POS_ATTR) ?? "").split(":").map(Number);
  const pos = { sectionIndex, lineIndex };
  const rowRect = row.getBoundingClientRect();
  const text = row.querySelector<HTMLElement>("p.leadsheet-doc");
  if (!text) {
    // A blank line: the chord is all it will hold.
    return { pos, lyric: "", lyricBefore: 0, chordsBefore: 0, marker: { left: rowRect.left + 8, top: rowRect.top, height: Math.max(rowRect.height, 18) } };
  }

  const hit = caretAt(x, y);
  const inside = hit && text.contains(hit.node) ? hit : null;
  const textRect = text.getBoundingClientRect();
  // Off the end of the text (or before its start): the nearer end.
  const atStart = !inside && x < textRect.left;

  let lyric = "";
  let chords = 0;
  let found: { lyricBefore: number; chordsBefore: number; node: Node; offset: number } | null = null;
  let last: { node: Node; offset: number } | null = null;
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const parent = n.parentElement;
    if (!parent || parent.closest(".select-none")) continue; // the time chip
    const isChord = Boolean(parent.closest(".leadsheet-chord"));
    if (!found && atStart) found = { lyricBefore: 0, chordsBefore: 0, node: n, offset: 0 };
    if (!found && inside && inside.node === n) {
      found = isChord
        ? { lyricBefore: lyric.length, chordsBefore: chords + 1, node: n, offset: n.length }
        : inside.offset === 0
          ? { lyricBefore: lyric.length, chordsBefore: chords, node: n, offset: 0 }
          : { lyricBefore: lyric.length + inside.offset, chordsBefore: 0, node: n, offset: inside.offset };
    }
    if (isChord) chords += 1;
    else if (n.length > 0) {
      lyric += n.data;
      chords = 0;
    }
    last = { node: n, offset: n.length };
  }
  if (!found) {
    if (!last) return null;
    found = { lyricBefore: lyric.length, chordsBefore: chords, ...last };
  }
  const r = rectAt(found.node, found.offset);
  return {
    pos,
    lyric,
    lyricBefore: found.lyricBefore,
    chordsBefore: found.chordsBefore,
    marker: { left: r.left, top: r.height ? r.top : textRect.top, height: r.height || textRect.height },
  };
}

/** Which chord on its line a chord element is, counting the ones the sheet shows. */
function chordIndexOf(chord: Element): number {
  const text = chord.closest("p.leadsheet-doc");
  return text ? [...text.querySelectorAll(".leadsheet-chord")].indexOf(chord) : -1;
}

/**
 * Chord dragging for the sheet. `begin` goes on a line's pointer-down: it
 * takes the press when it's on a chord, and returns whether it did. A press
 * that doesn't move is left to be a click; `justDropped` says when the click
 * the browser sends is the end of a drag instead.
 */
export function useSheetChordDrag() {
  const [ghost, setGhost] = useState<{ chord: string; x: number; y: number } | null>(null);
  const [marker, setMarker] = useState<LineDrop["marker"] | null>(null);
  const portal = useSongbookPortal();
  /** When the last drag ended, so the click the browser sends after it opens nothing. */
  const droppedAt = useRef(0);

  const begin = (
    e: React.PointerEvent,
    from: SheetLinePos,
    on: { drop: (from: SheetLinePos, chordIndex: number, drop: LineDrop) => void },
  ): boolean => {
    if (e.button !== 0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return false;
    const chord = (e.target as Element).closest(".leadsheet-chord");
    if (!chord) return false;
    const index = chordIndexOf(chord);
    if (index < 0) return false;
    e.preventDefault();
    // A line open for typing saves before anything moves.
    (document.activeElement as HTMLElement | null)?.blur?.();
    const id = e.pointerId;
    const start = { x: e.clientX, y: e.clientY };
    const label = chord.textContent ?? "";
    let dragging = false;
    let drop: LineDrop | null = null;
    const el = chord as HTMLElement;
    const body = document.body;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!dragging && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < DRAG_PX) return;
      if (!dragging) {
        dragging = true;
        el.style.opacity = "0.35";
        body.style.cursor = "grabbing";
        body.style.userSelect = "none";
      }
      setGhost({ chord: label, x: ev.clientX, y: ev.clientY });
      drop = readLineDrop(ev.clientX, ev.clientY);
      setMarker(drop?.marker ?? null);
    };

    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      el.style.opacity = "";
      body.style.cursor = "";
      body.style.userSelect = "";
      setGhost(null);
      setMarker(null);
      // A press that didn't move is left to the line's own click.
      if (!dragging) return;
      droppedAt.current = Date.now();
      if (ev.type === "pointerup") {
        const landed = readLineDrop(ev.clientX, ev.clientY) ?? drop;
        if (landed) on.drop(from, index, landed);
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return true;
  };

  const overlay =
    (ghost || marker) &&
    createPortal(
      <>
        {marker && (
          <div
            aria-hidden
            className='pointer-events-none fixed z-50 w-[2px] rounded bg-primary-solid'
            style={{ left: marker.left - 1, top: marker.top, height: marker.height }}
          />
        )}
        {ghost && (
          <div
            aria-hidden
            className='pointer-events-none fixed z-50 rounded-md bg-primary-solid px-1.5 py-0.5 font-mono text-sm text-ink-on-primary shadow-lg'
            style={{ left: ghost.x + 10, top: ghost.y + 12 }}
          >
            {ghost.chord}
          </div>
        )}
      </>,
      portal ?? document.body,
    );

  const justDropped = () => Date.now() - droppedAt.current < 400;

  return { begin, overlay, justDropped };
}
