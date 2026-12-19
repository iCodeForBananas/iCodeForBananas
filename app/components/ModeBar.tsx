"use client";

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { ChartCandlestick, Dumbbell, GraduationCap, Music } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { COLORS } from "./ModePicker";

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

const ICONS: Record<string, LucideIcon> = {
  Music,
  Trading: ChartCandlestick,
  Workout: Dumbbell,
  Education: GraduationCap,
};

const noSubscription = () => () => {};
/** The root layout's shell, which outlives every page: read once mounted. */
const appShell = () => document.getElementById("app-shell");

/**
 * The mode switch on phones and tablets: a row of icons along the bottom of
 * the screen, in place of the wordmark's dropdown. A tap changes which tools
 * the header's menu lists; it doesn't leave the page.
 *
 * It sits at the end of #app-shell, in the page's flow, so the scrolling area
 * above shrinks to make room rather than hiding under it. globals.css sets
 * --mode-bar-h while it is on screen, for anything pinned to the bottom.
 */
export default function ModeBar<M extends string>({
  modes,
  value,
  onChange,
}: {
  modes: readonly M[];
  value: M;
  onChange: (m: M) => void;
}) {
  const shell = useSyncExternalStore(noSubscription, appShell, () => null);
  if (!shell) return null;

  return createPortal(
    <nav
      id='mode-bar'
      data-track-view='header.mode-bar'
      aria-label='Workspace'
      className='flex h-14 shrink-0 items-stretch border-t border-line-subtle bg-surface-sunken lg:hidden print:hidden'
    >
      {modes
        .filter((m) => ICONS[m])
        .map((m) => {
          const Icon = ICONS[m];
          const current = m === value;
          return (
            <button
              key={m}
              data-track='header.mode-bar.mode'
              type='button'
              aria-label={m}
              title={m}
              aria-pressed={current}
              onClick={() => onChange(m)}
              className={cn("flex flex-1 items-center justify-center", focusRing)}
            >
              <span
                className={cn(
                  "flex h-9 w-14 items-center justify-center rounded-full transition-colors duration-120 ease-ui motion-reduce:transition-none",
                  current ? "bg-surface-overlay" : "text-ink-muted"
                )}
                style={current ? { color: COLORS[m] } : undefined}
              >
                <Icon className='h-5 w-5' aria-hidden strokeWidth={current ? 2.25 : 1.75} />
              </span>
            </button>
          );
        })}
    </nav>,
    shell
  );
}
