"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import ToolWindow from "./ToolWindow";
import { WINDOW_TOOLS } from "./tools";

/** Each tool loads the first time its window opens. */
const CONTENT: Record<string, ComponentType> = {
  "/circle-of-fifths": dynamic(() => import("@/app/circle-of-fifths/page-client")),
  "/chord-chart": dynamic(() => import("@/app/components/ChordChart")),
  "/chord-finder": dynamic(() => import("@/app/chord-finder/page-client")),
  "/scale-tool": dynamic(() => import("@/app/scale-tool/page-client")),
  // Opened from the header, so it starts listening straight away.
  "/tuner": dynamic(() =>
    import("@/app/tuner/page-client").then(({ default: Tuner }) => {
      function EmbeddedTuner() {
        return <Tuner embedded />;
      }
      return EmbeddedTuner;
    }),
  ),
  "/voice-range": dynamic(() => import("@/app/voice-range/page-client")),
};

/**
 * The tool windows that are open, in stacking order: the last is in front.
 * Closing one unmounts its tool, which lets go of the microphone where it had it.
 */
export default function ToolWindows({
  open,
  onFocus,
  onClose,
}: {
  open: string[];
  onFocus: (href: string) => void;
  onClose: (href: string) => void;
}) {
  return (
    <>
      {open.map((href, z) => {
        const tool = WINDOW_TOOLS.find((t) => t.href === href);
        const Content = CONTENT[href];
        if (!tool || !Content) return null;
        return (
          <ToolWindow
            key={href}
            id={href.slice(1)}
            title={tool.title}
            width={tool.width}
            order={WINDOW_TOOLS.indexOf(tool) % 4}
            z={z}
            onFocus={() => onFocus(href)}
            onClose={() => onClose(href)}
          >
            <Content />
          </ToolWindow>
        );
      })}
    </>
  );
}
