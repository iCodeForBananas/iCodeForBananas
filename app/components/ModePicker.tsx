"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/app/lib/utils";

/**
 * The header's mode switch, set as the second half of the wordmark:
 * "ICODEFORBANANAS / MUSIC", in the logo's face, size and tracking.
 *
 * Each mode's colour is the brand gold (the logo's own colour, which already
 * differs per theme) with only its hue turned, via relative colour syntax: the
 * same lightness, so all three sit beside the logo as siblings in light and
 * dark alike. Music is the gold itself, so it reads as one word with the logo.
 * Green and blue give up a little chroma to stay in gamut at the dark theme's
 * lightness.
 */
export const COLORS: Record<string, string> = {
  Music: "var(--ds-color-primary-text)",
  Trading: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 150)",
  Workout: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 250)",
  Education: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 320)",
  Analytics: "oklch(from var(--ds-color-primary-text) l calc(c * 0.85) 200)",
};

const WORDMARK = "font-display text-14 font-semibold uppercase tracking-[0.18em]";

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

export default function ModePicker<M extends string>({
  modes,
  value,
  onChange,
}: {
  modes: readonly M[];
  value: M;
  onChange: (m: M) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const listId = useId();

  const openList = () => {
    setActive(Math.max(0, modes.indexOf(value)));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  };
  const choose = (m: M) => {
    onChange(m);
    close(true);
  };

  useEffect(() => {
    if (open) optionRefs.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = modes.length - 1;
    if (e.key === "ArrowDown") setActive((i) => (i >= last ? 0 : i + 1));
    else if (e.key === "ArrowUp") setActive((i) => (i <= 0 ? last : i - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " ") choose(modes[active]);
    else if (e.key === "Escape") close(true);
    else if (e.key === "Tab") setOpen(false);
    else return;
    if (e.key !== "Tab") e.preventDefault();
  };

  return (
    <div ref={rootRef} className='relative mr-2 flex h-12 shrink-0 items-center'>
      <button
        data-track='mode-picker.mode'
        ref={buttonRef}
        type='button'
        aria-label={`Mode: ${value}`}
        aria-haspopup='listbox'
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openList();
          }
        }}
        style={{ color: COLORS[value] }}
        className={cn(
          WORDMARK,
          "group flex h-8 items-center gap-1.5 rounded-md pl-1 pr-1.5",
          "transition-colors duration-120 ease-ui motion-reduce:transition-none hover:bg-surface-overlay",
          open && "bg-surface-overlay",
          focusRing
        )}
      >
        <span className='text-primary-text opacity-40' aria-hidden>
          /
        </span>
        {value}
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 opacity-60 transition-transform duration-120 motion-reduce:transition-none group-hover:opacity-100",
            open && "rotate-180"
          )}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          id={listId}
          role='listbox'
          aria-label='Mode'
          onKeyDown={onListKey}
          className='absolute left-0 top-[calc(100%-0.25rem)] z-50 min-w-44 overflow-hidden rounded-md border border-line-subtle bg-surface-overlay p-1 shadow-overlay'
        >
          {modes.map((m, i) => (
            <li
              data-track='mode-picker.choose'
              key={m}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              role='option'
              aria-selected={m === value}
              tabIndex={i === active ? 0 : -1}
              onClick={() => choose(m)}
              onPointerEnter={() => setActive(i)}
              style={{ color: COLORS[m] }}
              className={cn(
                WORDMARK,
                "flex h-10 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 outline-none",
                i === active && "bg-surface-raised"
              )}
            >
              {m}
              {m === value && <Check className='h-4 w-4' aria-hidden />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
