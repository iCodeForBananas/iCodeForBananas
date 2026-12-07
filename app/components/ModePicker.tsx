"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/app/lib/utils";

/**
 * The header's mode switch: a full-height block of the current mode's colour
 * that opens a short list, each row in its own colour.
 *
 * The fills are set in oklch at one lightness and chroma so the three read as
 * a family, and bright enough to carry the page's near-black ink in both
 * themes. Hues sit well apart from the brand's gold (~78°).
 */
const COLORS: Record<string, string> = {
  Music: "oklch(0.74 0.17 318)", // orchid
  Trading: "oklch(0.82 0.17 160)", // mint
  Workout: "oklch(0.76 0.14 236)", // sky
};
const INK = "var(--ds-palette-light-foreground)";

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
    <div ref={rootRef} className='relative mr-1 flex h-12 shrink-0'>
      <button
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
        style={{ backgroundColor: COLORS[value], color: INK }}
        className={cn(
          "group flex h-12 min-w-28 items-center justify-between gap-2 px-4 text-13 font-bold uppercase tracking-wider",
          "transition-[background-color,filter] duration-120 ease-ui motion-reduce:transition-none hover:brightness-95",
          focusRing
        )}
      >
        {value}
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-120 motion-reduce:transition-none",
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
          className='absolute left-0 top-full z-50 w-full min-w-40 overflow-hidden shadow-overlay'
        >
          {modes.map((m, i) => (
            <li
              key={m}
              ref={(el) => {
                optionRefs.current[i] = el;
              }}
              role='option'
              aria-selected={m === value}
              tabIndex={i === active ? 0 : -1}
              onClick={() => choose(m)}
              onPointerEnter={() => setActive(i)}
              style={{ backgroundColor: COLORS[m], color: INK }}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-between gap-2 px-4 text-13 font-bold uppercase tracking-wider outline-none",
                i === active && "brightness-90"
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
