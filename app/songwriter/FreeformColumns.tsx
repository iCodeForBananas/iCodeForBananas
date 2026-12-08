"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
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
    </div>
  );
}

function apply(el: HTMLElement, { cols, fontPx, scroll }: ColumnFit) {
  el.style.columnCount = String(cols);
  el.style.fontSize = `${fontPx}px`;
  // Scrolling is the fallback only: a song that fits gets a fixed page.
  el.style.overflowY = scroll ? "auto" : "hidden";
  el.style.height = scroll ? "auto" : "100%";
}
