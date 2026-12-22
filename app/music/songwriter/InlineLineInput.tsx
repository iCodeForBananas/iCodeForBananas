"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { offsetAt, placeCaret, useChordDrag } from "./chordDragDom";
import { removeChordSpaced } from "./chordSpacing";

/**
 * One line of the song, edited where it sits on the sheet. No modal and no
 * box: the editor is laid exactly over the line, in the same type at the same
 * place, so opening it moves nothing. The caret goes where the line was
 * clicked.
 *
 * It edits the line as *stored*: brackets, cue tags and @0:12 markers come
 * through untouched unless they're typed over.
 *
 * - Leaving it (blur) saves it, if it changed.
 * - Enter saves it and opens a new line underneath, so a verse gets typed in
 *   one go.
 * - Escape puts the text back the way it was.
 * - Up and Down save it and move to the line above or below, once the caret
 *   is on the first or last row of a wrapped line.
 * - The bin past the end of the line deletes the line outright.
 * - A chord can be dragged along the line, or off it onto another one.
 *
 * The parent keys each instance by the stored text, so when a save lands the
 * editor starts over from what the song now says.
 */
export default function InlineLineInput({
  value,
  label,
  autoFocus = false,
  large = false,
  onFocused,
  onCommit,
  onDelete,
  onClose,
  onStep,
  leading,
  trailing,
  chordOut,
  className = "relative",
}: {
  /** The line as stored. Empty for a blank line, or a new one not in the song yet. */
  value: string;
  /** Read out for the editor and its delete button, e.g. "Chorus, line 3". */
  label: string;
  /** Takes focus when it mounts: where `openLineAt` said, else at the end. */
  autoFocus?: boolean;
  /** The sheet's large (fullscreen) type, to match the line it's laid over. */
  large?: boolean;
  /** Called once focus has been taken, so the parent can stop asking. */
  onFocused?: () => void;
  /** `andAnother` asks for a fresh line underneath once this one is stored. */
  onCommit: (text: string, andAnother: boolean) => void;
  /**
   * Takes the line out. Given the text the song should hold there right now,
   * so the parent can refuse if a save that landed first already moved it.
   */
  onDelete: (expected: string) => void;
  /** Called once focus leaves the editor, after any save. */
  onClose?: () => void;
  /**
   * Up or Down: move to the line above or below, given the text as typed and
   * the caret's x on screen. The parent saves it; true when it moved.
   */
  onStep?: (dir: 1 | -1, text: string, caretX: number | null) => boolean;
  /** Shown before the line, in the margin: the line's drag grip. */
  leading?: ReactNode;
  /** Drawn after the line's last word, worked out from the text as typed. */
  trailing?: (text: string) => ReactNode;
  /**
   * Somewhere else a chord dragged out of this line can go (another line of
   * the song): the bar to show at a point, and the drop, given the line as
   * typed less the chord. True when the drop was taken.
   */
  chordOut?: {
    marker: (x: number, y: number) => { left: number; top: number; height: number } | null;
    drop: (rest: string, chord: string, x: number, y: number) => boolean;
  };
  /** Where the editor sits: laid over the line it edits. */
  className?: string;
}) {
  const [text, setText] = useState(value);
  const editRef = useRef<HTMLDivElement>(null);
  /** The text as the element last reported it (the chord drag reads it). */
  const emitted = useRef<string | null>(value);
  // What was last handed to the parent, so the blur that follows an Enter
  // doesn't save the same text a second time.
  const committed = useRef(value);
  const drag = useChordDrag(
    editRef,
    emitted,
    setText,
    chordOut && {
      marker: chordOut.marker,
      drop: (x, y, now, span) => {
        const rest = removeChordSpaced(now, span.start, span.end).text;
        if (!chordOut.drop(rest, now.slice(span.start, span.end), x, y)) return false;
        // Saved along with the drop: nothing left for leaving the line to save.
        const el = editRef.current;
        if (el) el.textContent = rest;
        emitted.current = rest;
        committed.current = rest;
        setText(rest);
        el?.blur();
        return true;
      },
    },
  );
  /** Set once Up or Down has moved on, so the blur that follows doesn't close the next line. */
  const stepped = useRef(false);
  /** Focus is taken once, even where an effect runs twice (React's dev check). */
  const opened = useRef(false);

  useEffect(() => {
    const el = editRef.current;
    if (!el) return;
    noFocusZoom();
    if (!opened.current) el.textContent = value;
    if (!autoFocus || opened.current) return;
    opened.current = true;
    const at = takePendingOpen();
    placeCaret(el, at ? (offsetAt(el, at.x, at.y) ?? value.length) : value.length);
    onFocused?.();
    // Mount only: focusing again on a later render would steal the caret.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = () => {
    // On a phone the tap on the bin can blur the editor first, and a blur that
    // saved an emptied line has already deleted it.
    if (committed.current !== value && committed.current.trim() === "") return;
    onDelete(committed.current);
  };

  const commit = (andAnother: boolean) => {
    const now = emitted.current ?? text;
    if (!andAnother && now === committed.current) return;
    committed.current = now;
    onCommit(now, andAnother);
  };

  const size = large ? "text-[1.5em]" : "text-[1em]";
  // The same type as ChordLyricLine draws the line in, at every screen size,
  // so nothing shifts. iOS's zoom into small editable text is stopped by
  // `noFocusZoom` instead of by enlarging the text.
  const doc = `leadsheet-doc whitespace-pre-wrap break-words leading-relaxed ${size}`;

  return (
    <div className={className}>
      {leading && <div className='absolute right-full top-0 flex h-full min-h-8 items-stretch'>{leading}</div>}
      <div className='relative'>
        {/* What shows: the line inked as the sheet inks it. */}
        <p aria-hidden className={`${doc} pointer-events-none`}>
          {inked(text)}
          {trailing?.(text)}
        </p>
        {/* What's typed in: the same text, unpainted, laid over it. */}
        <div
          ref={editRef}
          data-track='songwriter.inline-line-input'
          role='textbox'
          aria-label={label}
          contentEditable='plaintext-only'
          suppressContentEditableWarning
          spellCheck={false}
          autoCapitalize='sentences'
          enterKeyHint='next'
          onPointerDown={drag.onPointerDown}
          onPointerMove={drag.onHover}
          onPointerLeave={drag.onLeave}
          onInput={(e) => {
            const el = e.currentTarget;
            let now = el.textContent ?? "";
            if (/[\r\n]/.test(now)) {
              // One line: a pasted break becomes a space.
              const sel = window.getSelection();
              let caret = now.length;
              if (sel?.focusNode && el.contains(sel.focusNode)) {
                const r = document.createRange();
                r.setStart(el, 0);
                r.setEnd(sel.focusNode, sel.focusOffset);
                caret = r.toString().length;
              }
              now = now.replace(/\r\n?|\n/g, " ");
              el.textContent = now;
              placeCaret(el, Math.min(caret, now.length));
            }
            emitted.current = now;
            setText(now);
          }}
          onBlur={() => {
            if (stepped.current) return;
            commit(false);
            onClose?.();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(true);
            } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && onStep) {
              if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.nativeEvent.isComposing) return;
              const el = e.currentTarget;
              const caret = caretRect(el);
              const box = el.getBoundingClientRect();
              const row = parseFloat(getComputedStyle(el).lineHeight) || 24;
              // On a wrapped line, the arrows move between its rows first.
              if (caret && e.key === "ArrowDown" && caret.bottom + row / 2 < box.bottom) return;
              if (caret && e.key === "ArrowUp" && caret.top - row / 2 > box.top) return;
              e.preventDefault();
              const now = emitted.current ?? text;
              if (onStep(e.key === "ArrowDown" ? 1 : -1, now, caret ? caret.left : null)) {
                committed.current = now;
                stepped.current = true;
              }
            } else if (e.key === "Escape") {
              e.preventDefault();
              const el = e.currentTarget;
              el.textContent = committed.current;
              emitted.current = committed.current;
              setText(committed.current);
              el.blur();
            }
          }}
          className={`${doc} absolute inset-0 text-transparent outline-none`}
          style={{ caretColor: "var(--ds-color-text-primary)" }}
        />
      </div>
      <Button
        data-track='songwriter.inline-line-input.delete'
        type='button'
        variant='ghost'
        size='icon'
        // Pointer-down would blur the editor first and save what's in it; the
        // delete should win, so keep focus where it is until the click lands.
        onMouseDown={(e) => e.preventDefault()}
        onClick={remove}
        aria-label={`Delete ${label}`}
        title='Delete this line'
        className='absolute left-full top-0 m-0 ml-1 h-full min-h-8 shrink-0'
      >
        <Trash2 className='h-4 w-4' />
      </Button>
      {drag.overlay}
    </div>
  );
}

/**
 * iOS Safari zooms the page into any editable text under 16px when it takes
 * focus. A viewport `maximum-scale=1` stops that, and on iOS only: Safari
 * still lets a person pinch to zoom with it set, where Android would not.
 */
function noFocusZoom() {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios) return;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (meta && !/maximum-scale/.test(meta.content)) meta.content += ", maximum-scale=1";
}

/** The line as the sheet inks it: every [..] in the chord colour, the rest as lyric. */
function inked(line: string): ReactNode {
  if (!line) return "\u00A0";
  return line.split(/(\[[^\]]*\])/g).map((part, i) =>
    part.startsWith("[") && part.endsWith("]") ? (
      <span key={i} className='leadsheet-chord font-semibold text-primary-text'>
        {part}
      </span>
    ) : (
      <span key={i} className='leadsheet-lyric text-ink-primary'>
        {part}
      </span>
    ),
  );
}

/** Where the caret is on screen, when it's in `el`. */
function caretRect(el: HTMLElement): DOMRect | null {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !el.contains(sel.focusNode)) return null;
  const range = sel.getRangeAt(0).cloneRange();
  range.collapse(false);
  const rect = range.getClientRects()[0] ?? null;
  return rect && (rect.width || rect.height) ? rect : null;
}

// --- Opening at a point ------------------------------------------------------

type PendingOpen = { x: number; y: number; at: number };
let pendingOpen: PendingOpen | null = null;

/** Says where the line about to open was clicked, so the editor can put the caret there. */
export function openLineAt(x: number, y: number) {
  pendingOpen = { x, y, at: Date.now() };
}

function takePendingOpen(): PendingOpen | null {
  const p = pendingOpen;
  pendingOpen = null;
  return p && Date.now() - p.at < 1000 ? p : null;
}
