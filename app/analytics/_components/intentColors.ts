import type { Intent } from "../_lib/journey";

/**
 * One hue per intention, in a fixed order so an intention keeps its color
 * whatever the filters show. The eight slots are the dataviz reference
 * palette, checked for colorblind separation against this app's light and
 * dark raised surfaces. Intentions past eight share a neutral gray and are
 * always named in text beside it.
 *
 * Defined as CSS variables on .analytics-viz (see INTENT_COLOR_CSS) so light
 * and dark each get their own steps.
 */
const SLOTS: Partial<Record<Intent, number>> = {
  "Viewing a song": 1,
  "Editing lines": 2,
  "Editing freeform": 3,
  "Signing in": 4,
  "Browsing songs": 5,
  "Viewing workouts": 6,
  "Practicing music": 7,
  Trading: 8,
};

const LIGHT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const DARK = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"];

const vars = (hexes: string[]) => hexes.map((h, i) => `--intent-${i + 1}: ${h};`).join(" ");

/** Dark is the app's default theme; [data-theme="light"] carries light. */
export const INTENT_COLOR_CSS = `.analytics-viz { ${vars(DARK)} --intent-0: var(--ds-color-text-muted); }
[data-theme="light"] .analytics-viz { ${vars(LIGHT)} }`;

export function intentColor(intent: Intent): string {
  return `var(--intent-${SLOTS[intent] ?? 0})`;
}
