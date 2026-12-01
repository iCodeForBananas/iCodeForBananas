// The song page's size and column limits. Their own module so the page can
// read them without pulling in the drums panel, which loads only when opened.

export const MIN_SCALE = 70;
export const MAX_SCALE = 160;

export const MIN_COLUMN_COUNT = 1;
export const MAX_COLUMN_COUNT = 4;
export const DEFAULT_COLUMN_COUNT = 2;

export const MIN_COLUMN_WIDTH_VW = 15;
export const MAX_COLUMN_WIDTH_VW = 50;
export const DEFAULT_COLUMN_WIDTH_VW = 30;
