"use client";

import { useMemo } from "react";
import { resolveChordShape } from "@/app/lib/chordShapes";
import { keyModeForChordType } from "@/app/lib/chordProgressions";
import { chordsInKey } from "@/app/lib/songPath";
import { retuneShape, type GuitarTuning } from "@/app/lib/tunings";
import ChordDiagram from "@/app/components/ChordDiagram";

const DIATONIC = { major: "I–ii–iii–IV–V–vi–vii°", minor: "i–ii°–III–iv–v–VI–VII" } as const;

/**
 * Every chord in the chosen key, drawn at once. On a touch screen this takes
 * the place of the wheel's hover preview, which a finger can only reach by
 * tapping and then covers.
 */
export default function KeyChords({
  rootNote,
  chordType,
  useFlats,
  tuning,
}: {
  rootNote: string;
  chordType: string;
  useFlats: boolean;
  tuning: GuitarTuning;
}) {
  const mode = keyModeForChordType(chordType);
  const chords = useMemo(
    () =>
      chordsInKey(DIATONIC[mode], rootNote, useFlats).map((c) => {
        const base = resolveChordShape(c.note, c.quality);
        return { ...c, shape: base ? retuneShape(base, tuning) : null };
      }),
    [mode, rootNote, useFlats, tuning]
  );

  return (
    <section data-track-view='circle-of-fifths.key-chords.key-chords' aria-labelledby='key-chords' className='rounded-lg border border-line-subtle bg-surface-raised p-4' data-testid='key-chords'>
      <h2 id='key-chords' className='mb-3 font-display text-17 font-semibold'>
        Chords in {rootNote} {mode}
      </h2>
      <div className='grid grid-cols-4 gap-3 sm:grid-cols-4'>
        {chords.map((c) => (
          <div key={c.roman} className='flex flex-col items-center gap-1'>
            <span className='text-12 font-semibold tracking-wider text-ink-muted'>{c.roman}</span>
            {c.shape ? (
              <div className='pointer-events-none'>
                <ChordDiagram shape={c.shape} label={c.symbol} useFlats={useFlats || c.symbol.includes("b")} tuning={tuning} />
              </div>
            ) : (
              <span className='py-6 text-15 font-semibold'>{c.symbol}</span>
            )}
          </div>
        ))}
      </div>
      <p className='mt-3 text-12 text-ink-muted'>Tap a key on the wheel to change key.</p>
    </section>
  );
}
