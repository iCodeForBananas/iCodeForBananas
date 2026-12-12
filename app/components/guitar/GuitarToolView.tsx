"use client";

import type { ReactNode } from "react";
import { useGuitarSettings } from "@/app/lib/guitarSettings";
import GuitarSettingsPanel from "./GuitarSettingsPanel";
import { useInToolWindow } from "@/app/components/toolWindow/tools";

/**
 * One guitar tool on its own page: a heading, the shared settings, then the tool.
 *
 * The settings card sits above every tool so the key, chord type, tuning and
 * position can be changed in place, and it is small enough to stay there.
 *
 * The tool is not mounted until the saved settings have arrived, so it never
 * draws the defaults and then swaps them for the chords you actually asked for.
 */
export default function GuitarToolView({
  title,
  tooltip,
  actions,
  fill,
  children,
}: {
  title: string;
  tooltip?: string;
  /** Sits at the far end of the heading row, above the settings. */
  actions?: ReactNode;
  /** Stretch to the height of the view, so the tool can fill what is left. */
  fill?: boolean;
  children: ReactNode;
}) {
  const { ready } = useGuitarSettings();
  // In a tool window the window's title bar names it, so the heading goes.
  const inWindow = useInToolWindow();
  if (!ready) return null;

  return (
    <div className={`flex flex-col gap-4 ${inWindow ? "p-4" : "p-4 sm:p-6"} ${fill ? "w-full flex-1" : ""}`}>
      {(!inWindow || actions) && (
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {!inWindow && (
            <h1 className="font-display text-20 font-semibold text-ink-primary" title={tooltip}>
              {title}
            </h1>
          )}
          {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
        </header>
      )}
      <GuitarSettingsPanel />
      {children}
    </div>
  );
}
