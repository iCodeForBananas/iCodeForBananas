"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { cn } from "@/app/lib/utils";
import { replacePiece, splitPieces } from "./freeformPieces";

/**
 * Freeform as a page of boxes, one per section, flowed into as many columns
 * as the screen has room for, so the whole song is in view and a click lands
 * the caret where the change goes. Each box grows to fit its text rather than
 * scrolling inside itself.
 *
 * It is still one text underneath: every box edits its slice of `value`.
 * Typing a new header like [Bridge] into a box splits it on the next render;
 * the caret follows into the new box.
 */
export default function FreeformPieces({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
}) {
  const pieces = useMemo(() => splitPieces(value), [value]);
  const boxes = useRef<(HTMLTextAreaElement | null)[]>([]);
  /** Where the caret was, as an offset into the whole text, after a split or merge. */
  const caret = useRef<number | null>(null);

  // Fit every box to its text (field-sizing does this where supported; this
  // covers the browsers that don't have it yet).
  useLayoutEffect(() => {
    for (const el of boxes.current) {
      if (!el) continue;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + 2}px`;
    }
  }, [pieces]);

  // After a header was typed or removed, the pieces shifted: put the caret
  // back where it was in the text, in whichever box now holds that spot.
  useLayoutEffect(() => {
    const at = caret.current;
    if (at === null) return;
    caret.current = null;
    let start = 0;
    for (let i = 0; i < pieces.length; i++) {
      const end = start + pieces[i].length;
      if (at <= end || i === pieces.length - 1) {
        const el = boxes.current[i];
        el?.focus();
        el?.setSelectionRange(at - start, at - start);
        return;
      }
      start = end + 1;
    }
  }, [pieces]);

  return (
    <div className='columns-1 gap-3 sm:columns-[19rem]' data-testid='freeform-pieces'>
      {pieces.map((piece, i) => (
        <textarea
          key={i}
          ref={(el) => {
            boxes.current[i] = el;
          }}
          value={piece}
          rows={1}
          spellCheck={false}
          placeholder={i === 0 ? placeholder : undefined}
          aria-label={i === 0 ? "Song: title and details" : `Song: section ${i}`}
          onChange={(e) => {
            const next = replacePiece(pieces, i, e.target.value);
            if (splitPieces(next).length !== pieces.length) {
              const offset = pieces.slice(0, i).reduce((n, p) => n + p.length + 1, 0);
              caret.current = offset + e.target.selectionStart;
            }
            onChange(next);
          }}
          className={cn(
            "mb-3 block w-full resize-none overflow-hidden break-inside-avoid rounded-lg border border-line-subtle bg-surface-raised px-3 py-2",
            "font-[inherit] text-15 leading-[1.55] text-ink-primary [field-sizing:content] placeholder:text-ink-muted",
            "transition-colors duration-120 ease-ui motion-reduce:transition-none",
            "hover:border-line-strong focus:border-primary-solid focus:outline-none",
            i === 0 && "bg-surface-base"
          )}
        />
      ))}
    </div>
  );
}
