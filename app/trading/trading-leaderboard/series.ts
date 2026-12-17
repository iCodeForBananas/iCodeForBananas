/**
 * One color per deployment, in this order so that no two neighbors in the
 * legend are confusable under color-blindness (checked with the dataviz
 * validator in both themes). Past eight the hues come round again, drawn
 * dashed in the chart and as a ring in the table, so no two deployments look
 * the same (the design system has six identity colors; see color.track).
 */
const SERIES_COLORS = [
  "var(--ds-color-track-4)",
  "var(--ds-color-track-6)",
  "var(--ds-color-track-2)",
  "var(--ds-color-accent-solid)",
  "var(--ds-color-track-3)",
  "var(--ds-color-ansi-bright-yellow)",
  "var(--ds-color-track-1)",
  "var(--ds-color-track-5)",
];
export const colorAt = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];
/** Past the eighth deployment the hues repeat, so the repeats are dashed to stay told apart. */
export const dashAt = (i: number) => (i < SERIES_COLORS.length ? undefined : "6 3");

export const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
