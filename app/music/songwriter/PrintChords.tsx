"use client";

import { useMemo } from "react";
import ChordDiagram from "@/app/components/ChordDiagram";
import { useGuitarSettings } from "@/app/lib/guitarSettings";
import { retuneShape } from "@/app/lib/tunings";
import type { LeadSheet } from "./shared";
import { sheetToSong } from "./song";
import { songChords } from "./songChords";

/**
 * The chords a song uses, drawn as a row of diagrams under its title on the
 * printed (or saved-as-PDF) lead sheet: the shapes for the key it is being
 * read in and the tuning the guitar tools are set to. Ink is fixed dark, since
 * paper is white whatever theme the screen is in.
 */
export function PrintChords({ sheet, transposeSteps = 0 }: { sheet: LeadSheet; transposeSteps?: number }) {
  const { tuning } = useGuitarSettings();
  const chords = useMemo(
    () =>
      songChords(sheetToSong(sheet), transposeSteps)
        .map((c) => ({ ...c, shape: c.shape ? retuneShape(c.shape, tuning) : null }))
        .filter((c) => c.shape),
    [sheet, transposeSteps, tuning]
  );
  if (chords.length === 0) return null;

  return (
    <div
      data-testid='print-chords'
      className='print-ink mb-6 flex flex-wrap gap-x-5 gap-y-3 border-b border-line-subtle pb-4'
      style={
        {
          "--chord-ink": "#111",
          "--ds-color-text-on-primary": "#fff",
          "--ds-color-text-muted": "#555",
          breakInside: "avoid",
        } as React.CSSProperties
      }
    >
      {chords.map((c) => (
        <div key={c.symbol} style={{ zoom: 0.8, breakInside: "avoid" }}>
          <ChordDiagram shape={c.shape!} label={c.symbol} useFlats={c.symbol.includes("b")} tuning={tuning} dotColor='#111' fixedSize />
        </div>
      ))}
    </div>
  );
}
