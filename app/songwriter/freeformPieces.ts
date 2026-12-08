import { asSectionHeader } from "./songText";

/**
 * The song text cut at each section header, so Freeform can show every
 * section as its own box. The cut is lossless: joining the pieces with "\n"
 * gives back the text exactly, blank lines and all.
 *
 * The first piece is whatever comes before the first header (the title and
 * the Key/Tempo lines); it is always there, even when empty, so a song with
 * no sections yet still has somewhere to type.
 */
export function splitPieces(text: string): string[] {
  const lines = text.split("\n");
  const pieces: string[][] = [[]];
  lines.forEach((line, i) => {
    if (i > 0 && asSectionHeader(line) !== null) pieces.push([]);
    pieces[pieces.length - 1].push(line);
  });
  return pieces.map((p) => p.join("\n"));
}

/** The text with piece `index` replaced by `value`. */
export function replacePiece(pieces: string[], index: number, value: string): string {
  return pieces.map((p, i) => (i === index ? value : p)).join("\n");
}
