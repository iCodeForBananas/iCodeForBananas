"use client";

// The pointer half of dragging an inline chord: which [..] is under the
// pointer, the ghost that follows it, the bar where it will land, and the
// text once it has. Shared by Freeform (the whole song as one text) and the
// one-line editor in Edit lines. The text half is in chordDrag.ts.

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { chordSpanAt, dropOffset, moveChord, type ChordSpan } from "./chordDrag";
export type { ChordSpan };
import { useSongbookPortal } from "./portal";

const DRAG_PX = 4;
const HIGHLIGHT_CSS =
  "::highlight(chord-hover){background-color:color-mix(in srgb,var(--color-primary-solid) 18%,transparent)}" +
  "::highlight(chord-drag){background-color:color-mix(in srgb,var(--color-primary-solid) 30%,transparent);color:var(--color-ink-muted)}";

type Point = { x: number; y: number };
type Marker = { left: number; top: number; height: number };

export interface ChordOutside {
  marker: (x: number, y: number) => Marker | null;
  /** True when it was taken: the chord has gone, and the text is the caller's to settle. */
  drop: (x: number, y: number, text: string, span: ChordSpan) => boolean;
}

/** Highlights a range of the text by name, where the browser can (CSS Custom Highlights). */
function highlight(name: string, range: Range | null) {
  const reg = (globalThis.CSS as unknown as { highlights?: Map<string, unknown> })?.highlights;
  const H = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!reg || !H) return;
  if (range) reg.set(name, new H(range));
  else reg.delete(name);
}

/** The caret position (in the element's text) nearest a point on screen, or null when it's outside. */
export function offsetAt(el: HTMLElement, x: number, y: number): number | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  let node: Node | null = null;
  let off = 0;
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y);
    if (p) [node, off] = [p.offsetNode, p.offset];
  } else if (d.caretRangeFromPoint) {
    const r = d.caretRangeFromPoint(x, y);
    if (r) [node, off] = [r.startContainer, r.startOffset];
  }
  if (!node || !el.contains(node)) return null;
  const r = document.createRange();
  r.setStart(el, 0);
  r.setEnd(node, off);
  return r.toString().length;
}

/** A DOM position for a caret position in the element's text. */
function locate(el: HTMLElement, offset: number): [Node, number] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = offset;
  let last: Text | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    if (left <= n.length) return [n, left];
    left -= n.length;
    last = n;
  }
  return last ? [last, last.length] : [el, 0];
}

export function rangeOf(el: HTMLElement, start: number, end: number): Range {
  const r = document.createRange();
  r.setStart(...locate(el, start));
  r.setEnd(...locate(el, end));
  return r;
}

/** Puts the caret at a position in the element's text, and focus in the element. */
export function placeCaret(el: HTMLElement, offset: number) {
  el.focus();
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(rangeOf(el, offset, offset));
}

/** The chord under the pointer, only when the pointer is on its glyphs (not just nearest to it). */
function chordUnder(el: HTMLElement, text: string, x: number, y: number): ChordSpan | null {
  const off = offsetAt(el, x, y);
  if (off === null) return null;
  const span = chordSpanAt(text, off);
  if (!span) return null;
  for (const rect of rangeOf(el, span.start, span.end).getClientRects()) {
    if (x >= rect.left - 1 && x <= rect.right + 1 && y >= rect.top && y <= rect.bottom) return span;
  }
  return null;
}

/**
 * Dragging the inline chords of a plain-text editable element. `emittedRef`
 * holds the last text the element reported; `onChange` hears the text after
 * a chord has moved, once it is already in the element.
 *
 * A press on a chord that doesn't move is a click: the caret goes where it
 * was pressed, as on any other text.
 */
export function useChordDrag(
  textRef: React.RefObject<HTMLElement | null>,
  emittedRef: React.MutableRefObject<string | null>,
  onChange: (text: string) => void,
  /** Somewhere a chord can go outside the element: the bar to show there, and the drop. */
  outside?: ChordOutside,
) {
  const [ghost, setGhost] = useState<{ chord: string; at: Point } | null>(null);
  const [marker, setMarker] = useState<Marker | null>(null);
  const hovering = useRef(false);
  const portal = useSongbookPortal();

  /** The element's text as one text node, so positions in the text and in the DOM agree. */
  const flatText = (el: HTMLElement): string => {
    const text = emittedRef.current ?? el.innerText.replace(/\r\n?/g, "\n");
    if (el.childNodes.length !== 1 || el.firstChild?.nodeType !== Node.TEXT_NODE || el.textContent !== text) {
      el.textContent = text;
      emittedRef.current = text;
    }
    return text;
  };

  const onHover = (e: React.PointerEvent<HTMLElement>) => {
    const el = textRef.current;
    if (!el || e.buttons || e.pointerType !== "mouse") return;
    const span = chordUnder(el, el.textContent ?? "", e.clientX, e.clientY);
    highlight("chord-hover", span ? rangeOf(el, span.start, span.end) : null);
    if (Boolean(span) !== hovering.current) {
      hovering.current = Boolean(span);
      el.style.cursor = span ? "grab" : "";
    }
  };

  const onLeave = () => {
    highlight("chord-hover", null);
    if (textRef.current && hovering.current) textRef.current.style.cursor = "";
    hovering.current = false;
  };

  /**
   * Starts a drag for a press at (x, y), if it is on a chord. True when it
   * was, and the press is this hook's from here on.
   */
  const start = (x: number, y: number, pointerId: number): boolean => {
    const el = textRef.current;
    if (!el || !chordUnder(el, el.textContent ?? "", x, y)) return false;
    const text = flatText(el);
    const span = chordUnder(el, text, x, y);
    if (!span) return false;
    highlight("chord-hover", null);
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // The pointer is already up: the press ends as a click below.
    }
    const from = { x, y };
    let dragging = false;
    let to: number | null = null;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!dragging && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < DRAG_PX) return;
      if (!dragging) {
        dragging = true;
        el.style.cursor = "grabbing";
        highlight("chord-drag", rangeOf(el, span.start, span.end));
      }
      setGhost({ chord: text.slice(span.start, span.end), at: { x: ev.clientX, y: ev.clientY } });
      const off = offsetAt(el, ev.clientX, ev.clientY);
      to = off === null ? null : dropOffset(text, off);
      if (to === null || (to >= span.start && to <= span.end)) {
        setMarker(to === null && outside ? outside.marker(ev.clientX, ev.clientY) : null);
        return;
      }
      const rect = rangeOf(el, to, to).getBoundingClientRect();
      setMarker({ left: rect.left, top: rect.top, height: rect.height || 18 });
    };

    const end = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
      el.style.cursor = "";
      hovering.current = false;
      highlight("chord-drag", null);
      setGhost(null);
      setMarker(null);
      if (dragging && ev.type === "pointerup" && to === null && outside?.drop(ev.clientX, ev.clientY, text, span)) return;
      let caret = span.start;
      if (!dragging) {
        caret = offsetAt(el, ev.clientX, ev.clientY) ?? span.start;
      } else if (ev.type === "pointerup" && to !== null) {
        const moved = moveChord(text, span, to);
        if (moved) {
          el.textContent = moved.text;
          emittedRef.current = moved.text;
          onChange(moved.text);
          caret = moved.caret;
        }
      }
      placeCaret(el, caret);
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return true;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    // Ours from here: no text selection, no caret yet.
    if (start(e.clientX, e.clientY, e.pointerId)) e.preventDefault();
  };

  // Fixed-position, so outside anything that might be transformed (a line
  // being sorted). Only there mid-drag, so never part of hydration.
  const floating = (marker || ghost) && (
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
          style={{ left: ghost.at.x + 10, top: ghost.at.y + 12 }}
        >
          {ghost.chord}
        </div>
      )}
    </>
  );
  const overlay = (
    <>
      <style>{HIGHLIGHT_CSS}</style>
      {floating && createPortal(floating, portal ?? document.body)}
    </>
  );

  return { onPointerDown, onHover, onLeave, start, overlay };
}
