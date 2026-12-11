"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { chordSpanAt, dropOffset, moveChord, type ChordSpan } from "./chordDrag";
import { fitColumns, type ColumnFit } from "./freeformFit";

/**
 * Freeform as one page of text set in newspaper columns: the song flows from
 * the foot of one column to the top of the next, the columns share the width
 * evenly, and the whole thing sits in the height the screen has, so there is
 * nothing to scroll and a click puts the caret exactly where the change goes.
 *
 * How many columns, and at what size, is worked out from what is on screen
 * (see fitColumns): the largest type at which the song fits across the width
 * in as many columns as there is room for. A song too long for that even at
 * the smallest size scrolls, as a last resort.
 *
 * The text is a plain-text editable element rather than a textarea, because
 * only an element's text can run on from one column into the next.
 *
 * An inline chord can be dragged to anywhere else in the song: press on its
 * [..], move, and let go where it should go. A press that doesn't move puts
 * the caret there, as on any other text, so a chord can still be typed over.
 */
export default function FreeformColumns({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  /** The last text this element reported, so its own echo isn't written back. */
  const emitted = useRef<string | null>(null);

  // Text from outside (loading, Replace Chord, History) goes in; the user's
  // own typing is already there, and rewriting it would lose the caret.
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || value === emitted.current) return;
    el.textContent = value;
    emitted.current = value;
  }, [value]);

  const fit = useCallback(() => {
    const box = boxRef.current;
    const el = textRef.current;
    if (!box || !el) return;
    const result: ColumnFit = fitColumns(box.clientWidth, (cols, fontPx) => {
      apply(el, { cols, fontPx, scroll: false });
      return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
    });
    apply(el, result);
  }, []);

  const drag = useChordDrag(textRef, emitted, onChange);

  // Refit on every change of text and on every resize of the space.
  useLayoutEffect(fit, [value, fit]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(() => fit());
    ro.observe(box);
    return () => ro.disconnect();
  }, [fit]);

  return (
    <div ref={boxRef} className='h-full min-h-0 w-full'>
      <div
        ref={textRef}
        role='textbox'
        aria-multiline='true'
        aria-label='Song'
        contentEditable='plaintext-only'
        suppressContentEditableWarning
        spellCheck={false}
        data-placeholder={placeholder}
        data-testid='freeform-text'
        data-track='songwriter.freeform-columns.song'
        onPointerDown={drag.onPointerDown}
        onPointerMove={drag.onHover}
        onPointerLeave={drag.onLeave}
        onInput={(e) => {
          const text = (e.currentTarget as HTMLDivElement).innerText.replace(/\r\n?/g, "\n");
          emitted.current = text;
          onChange(text);
        }}
        className={[
          "h-full w-full whitespace-pre-wrap break-words text-ink-primary outline-none",
          "[column-gap:2.5rem] [column-rule:1px_solid_var(--color-line-subtle)]",
          "empty:before:pointer-events-none empty:before:text-ink-muted empty:before:content-[attr(data-placeholder)]",
        ].join(" ")}
        style={{ lineHeight: 1.55 }}
      />
      {drag.overlay}
    </div>
  );
}

// --- Dragging chords ---------------------------------------------------------

const DRAG_PX = 4;
const HIGHLIGHT_CSS =
  "::highlight(chord-hover){background-color:color-mix(in srgb,var(--color-primary-solid) 18%,transparent)}" +
  "::highlight(chord-drag){background-color:color-mix(in srgb,var(--color-primary-solid) 30%,transparent);color:var(--color-ink-muted)}";

type Point = { x: number; y: number };
type Marker = { left: number; top: number; height: number };

/** Highlights a range of the text by name, where the browser can (CSS Custom Highlights). */
function highlight(name: string, range: Range | null) {
  const reg = (globalThis.CSS as unknown as { highlights?: Map<string, unknown> })?.highlights;
  const H = (globalThis as unknown as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
  if (!reg || !H) return;
  if (range) reg.set(name, new H(range));
  else reg.delete(name);
}

/** The caret position (in the element's text) nearest a point on screen, or null when it's outside. */
function offsetAt(el: HTMLElement, x: number, y: number): number | null {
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

function rangeOf(el: HTMLElement, start: number, end: number): Range {
  const r = document.createRange();
  r.setStart(...locate(el, start));
  r.setEnd(...locate(el, end));
  return r;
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

function useChordDrag(
  textRef: React.RefObject<HTMLDivElement | null>,
  emittedRef: React.MutableRefObject<string | null>,
  onChange: (text: string) => void,
) {
  const [ghost, setGhost] = useState<{ chord: string; at: Point } | null>(null);
  const [marker, setMarker] = useState<Marker | null>(null);
  const hovering = useRef(false);

  /** The element's text as one text node, so positions in the text and in the DOM agree. */
  const flatText = (el: HTMLElement): string => {
    const text = emittedRef.current ?? el.innerText.replace(/\r\n?/g, "\n");
    if (el.childNodes.length !== 1 || el.firstChild?.nodeType !== Node.TEXT_NODE || el.textContent !== text) {
      el.textContent = text;
      emittedRef.current = text;
    }
    return text;
  };

  const onHover = (e: React.PointerEvent<HTMLDivElement>) => {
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

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = textRef.current;
    if (!el || e.button !== 0 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!chordUnder(el, el.textContent ?? "", e.clientX, e.clientY)) return;
    const text = flatText(el);
    const span = chordUnder(el, text, e.clientX, e.clientY);
    if (!span) return;
    // Ours from here: no text selection, no caret yet.
    e.preventDefault();
    highlight("chord-hover", null);
    const id = e.pointerId;
    el.setPointerCapture(id);
    const from = { x: e.clientX, y: e.clientY };
    let dragging = false;
    let to: number | null = null;

    const move = (ev: PointerEvent) => {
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
        setMarker(null);
        return;
      }
      const rect = rangeOf(el, to, to).getBoundingClientRect();
      setMarker({ left: rect.left, top: rect.top, height: rect.height || 18 });
    };

    const end = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
      el.style.cursor = "";
      hovering.current = false;
      highlight("chord-drag", null);
      setGhost(null);
      setMarker(null);
      let caret = span.start;
      if (!dragging) {
        // A click: the caret goes where it was pressed, as on any text.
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
      el.focus();
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(rangeOf(el, caret, caret));
    };

    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };

  const overlay = (
    <>
      <style>{HIGHLIGHT_CSS}</style>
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

  return { onPointerDown, onHover, onLeave, overlay };
}

function apply(el: HTMLElement, { cols, fontPx, scroll }: ColumnFit) {
  el.style.columnCount = String(cols);
  el.style.fontSize = `${fontPx}px`;
  // Scrolling is the fallback only: a song that fits gets a fixed page.
  el.style.overflowY = scroll ? "auto" : "hidden";
  el.style.height = scroll ? "auto" : "100%";
}
