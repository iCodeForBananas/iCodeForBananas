/** A ChordDiagram's own footprint at zoom 1, label and padding included. */
const CELL_W = 170;
const CELL_H = 230;

/**
 * The column count and zoom that make n diagrams as large as the box allows.
 * Tries every column count and keeps whichever lets each diagram grow most.
 */
export function bestFit(n: number, width: number, height: number): { cols: number; zoom: number } {
  let best = { cols: 1, zoom: 0 };
  for (let cols = 1; cols <= Math.max(1, n); cols++) {
    const rows = Math.ceil(n / cols);
    const zoom = Math.min(width / cols / CELL_W, height / rows / CELL_H);
    if (zoom > best.zoom) best = { cols, zoom };
  }
  return { cols: best.cols, zoom: Math.max(0.6, Math.min(best.zoom, 4)) };
}
