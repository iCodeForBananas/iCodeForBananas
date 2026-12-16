/** Type sizes Freeform tries, largest first. */
export const FONT_STEPS = [22, 21, 20, 19, 18, 17, 16, 15, 14, 13];
/** On a phone the type stops shrinking here, and a long song scrolls instead. */
export const PHONE_MIN_FONT = 15;
export const PHONE_WIDTH = 640;
/**
 * On a phone the song is one column at this size, scrolled like any text. 16px
 * is the floor iOS needs to not zoom into the field when it is tapped.
 */
export const PHONE_FONT = 16;
/** A column is never narrower than this many ems: room for a lyric line. */
export const MIN_COLUMN_EM = 18;
/** The gap between columns, in px (2.5rem). */
export const COLUMN_GAP = 40;

export interface ColumnFit {
  cols: number;
  fontPx: number;
  /** Nothing fit: fall back to scrolling at the smallest size. */
  scroll: boolean;
}

/** How many columns of at least MIN_COLUMN_EM fit across `width` at `fontPx`. */
export function maxColumns(width: number, fontPx: number): number {
  return Math.max(1, Math.floor((width + COLUMN_GAP) / (MIN_COLUMN_EM * fontPx + COLUMN_GAP)));
}

/**
 * The layout for Freeform: the largest type at which the whole song fits in
 * as many columns as the width has room for, which fills the width and most
 * of the height. Then, at that size, the fewest of those columns that still
 * hold it, so a short song doesn't end up in thin slivers. `fits` lays the
 * text out at a trial and says whether it stayed inside the space.
 */
export function fitColumns(width: number, fits: (cols: number, fontPx: number) => boolean): ColumnFit {
  const steps = width < PHONE_WIDTH ? FONT_STEPS.filter((f) => f >= PHONE_MIN_FONT) : FONT_STEPS;
  for (const fontPx of steps) {
    const most = maxColumns(width, fontPx);
    if (!fits(most, fontPx)) continue;
    let cols = most;
    while (cols > 1 && fits(cols - 1, fontPx)) cols--;
    return { cols, fontPx, scroll: false };
  }
  const fontPx = steps[steps.length - 1];
  return { cols: maxColumns(width, fontPx), fontPx, scroll: true };
}
