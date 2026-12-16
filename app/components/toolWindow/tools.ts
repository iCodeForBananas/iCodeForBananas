import { createContext, useContext } from "react";

/**
 * The music tools the header opens in a window over the page that's up,
 * rather than navigating to them, so a song stays where it was. Their links
 * are still real links: a modified or middle click, or a click on the tool's
 * own page, goes to the page.
 */
export const WINDOW_TOOLS: { href: string; title: string; width: number }[] = [
  { href: "/music/circle-of-fifths", title: "Circle of Fifths", width: 620 },
  { href: "/music/chord-chart", title: "Chord Chart", width: 460 },
  { href: "/music/chord-finder", title: "Chord Finder", width: 900 },
  { href: "/music/scale-tool", title: "Scales", width: 900 },
  { href: "/music/tuner", title: "Tuner", width: 540 },
  { href: "/music/voice-range", title: "Voice Range", width: 640 },
];

export const isWindowTool = (href: string) => WINDOW_TOOLS.some((t) => t.href === href);

/** True inside a tool window: a tool drops its page heading, since the window has its own. */
export const InToolWindow = createContext(false);
export const useInToolWindow = () => useContext(InToolWindow);
