"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/app/components/ui/button";
import { useChordDrag } from "./chordDragDom";
import { fitColumns, PHONE_FONT, PHONE_WIDTH, type ColumnFit } from "./freeformFit";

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
 * A phone is the exception: one column at a readable size that scrolls, since
 * shrinking a song to fit a phone screen leaves it unreadable, and the
 * on-screen keyboard covers half of whatever page it was fitted to.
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
    if (box.clientWidth < PHONE_WIDTH) {
      apply(box, el, { cols: 1, fontPx: PHONE_FONT, scroll: true });
      return;
    }
    const result: ColumnFit = fitColumns(box.clientWidth, (cols, fontPx) => {
      apply(box, el, { cols, fontPx, scroll: false });
      return el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
    });
    apply(box, el, result);
  }, []);

  const drag = useChordDrag(textRef, emitted, onChange);

  /**
   * Typing with an on-screen keyboard up: where the part of the screen that
   * can still be seen is. Null otherwise.
   */
  const [typing, setTyping] = useState<{ top: number; height: number } | null>(null);

  // With the keyboard up, most of the screen is under it, and on a phone the
  // title and buttons take most of what's left. So while typing, the song
  // takes over everything that can still be seen, and the caret is kept in
  // view as it moves. The keyboard going away, or Done, puts it back.
  useEffect(() => {
    const vv = window.visualViewport;
    const el = textRef.current;
    if (!vv || !el) return;
    /** The tallest the visible screen has been: its height with no keyboard. */
    let tallest = vv.height;
    const reveal = () => {
      if (document.activeElement !== el) return;
      const sel = window.getSelection();
      if (!sel?.rangeCount || !el.contains(sel.focusNode)) return;
      const range = sel.getRangeAt(0).cloneRange();
      range.collapse(false);
      const caret = range.getClientRects()[0];
      const scroller = boxRef.current;
      if (!caret || !scroller) return;
      const box = scroller.getBoundingClientRect();
      const bottom = Math.min(box.bottom, vv.offsetTop + vv.height) - 16;
      const top = Math.max(box.top, vv.offsetTop) + 8;
      if (caret.bottom > bottom) scroller.scrollTop += caret.bottom - bottom;
      else if (caret.top < top) scroller.scrollTop -= top - caret.top;
    };
    const update = () => {
      tallest = Math.max(tallest, vv.height);
      // A keyboard takes far more than browser chrome coming and going does.
      const keyboard = document.activeElement === el && vv.height < tallest - 120;
      setTyping((prev) => {
        if (!keyboard) return null;
        const next = { top: Math.round(vv.offsetTop), height: Math.round(vv.height) };
        return prev && prev.top === next.top && prev.height === next.height ? prev : next;
      });
      requestAnimationFrame(reveal);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    el.addEventListener("focus", update);
    el.addEventListener("blur", update);
    document.addEventListener("selectionchange", reveal);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      el.removeEventListener("focus", update);
      el.removeEventListener("blur", update);
      document.removeEventListener("selectionchange", reveal);
    };
  }, []);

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
    <div
      data-track-view={typing ? "songwriter.freeform-columns.typing" : undefined}
      className={typing ? "fixed inset-x-0 z-[60] flex flex-col bg-surface-base px-4 pb-2 pt-2" : "h-full min-h-0 w-full"}
      style={typing ? { top: typing.top, height: typing.height } : undefined}
    >
      {typing && (
        <div className='flex shrink-0 justify-end pb-1'>
          <Button
            data-track='songwriter.freeform-columns.done'
            variant='secondary'
            size='sm'
            // Keep the caret: the press would otherwise take focus first.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => textRef.current?.blur()}
          >
            Done
          </Button>
        </div>
      )}
      <div ref={boxRef} className={typing ? "min-h-0 w-full flex-1" : "h-full min-h-0 w-full"}>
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
        // A finger on a chord scrolls like anywhere else; chords move with a mouse.
        onPointerDown={(e) => {
          if (e.pointerType !== "touch") drag.onPointerDown(e);
        }}
        onPointerMove={drag.onHover}
        onPointerLeave={drag.onLeave}
        onInput={(e) => {
          const text = (e.currentTarget as HTMLDivElement).innerText.replace(/\r\n?/g, "\n");
          emitted.current = text;
          onChange(text);
        }}
        className={[
          "h-full w-full whitespace-pre-wrap break-words text-ink-primary outline-none",
          // Each column runs to the foot of the page before the next starts,
          // rather than the song being split evenly and every column ending
          // part way down.
          "[column-fill:auto] [column-gap:2.5rem] [column-rule:1px_solid_var(--color-line-subtle)]",
          "empty:before:pointer-events-none empty:before:text-ink-muted empty:before:content-[attr(data-placeholder)]",
        ].join(" ")}
        style={{ lineHeight: 1.55 }}
      />
      {drag.overlay}
      </div>
    </div>
  );
}

function apply(box: HTMLElement, el: HTMLElement, { cols, fontPx, scroll }: ColumnFit) {
  el.style.columnCount = String(cols);
  el.style.fontSize = `${fontPx}px`;
  // Scrolling is the fallback only: a song that fits gets a fixed page. One
  // that doesn't grows to its full length and the space around it scrolls;
  // left to grow on its own, the page would clip it.
  el.style.overflowY = "hidden";
  el.style.height = scroll ? "auto" : "100%";
  el.style.minHeight = scroll ? "100%" : "";
  box.style.overflowY = scroll ? "auto" : "hidden";
}
