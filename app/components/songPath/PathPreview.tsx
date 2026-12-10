"use client";

import { useState } from "react";
import { cn } from "@/app/lib/utils";
import { defaultPlacement, lyricLines, moveChord, validPlacement } from "@/app/lib/songPath";

/**
 * The verse as it will be saved, with every chord movable: tap a chord to pick
 * it up, then tap the word it should land on (or the end of the line). Chords
 * stay in playing order, so one moved past its neighbour takes it along.
 */
export default function PathPreview({
  lyrics,
  chords,
  placements,
  onChange,
}: {
  lyrics: string;
  chords: string[];
  /** Keyed by the line's text; see verseText. */
  placements: Record<string, number[]>;
  onChange: (next: Record<string, number[]>) => void;
}) {
  const lines = lyricLines(lyrics);
  const [held, setHeld] = useState<{ line: number; chord: number } | null>(null);

  if (lines.length === 0) {
    return (
      <div className='flex flex-wrap gap-2' data-testid='path-preview'>
        {chords.map((c, i) => (
          <span key={i} className='rounded-sm bg-surface-overlay px-2 py-1 font-mono text-15 font-semibold text-primary-text'>
            {c}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className='flex flex-col gap-4' data-testid='path-preview'>
      <p className='text-12 text-ink-muted' aria-live='polite'>
        {held ? `Now tap the word ${chords[held.chord]} should land on.` : "Tap a chord, then the word it should land on."}
      </p>
      {lines.map((line, li) => {
        const words = line.split(/\s+/).filter(Boolean);
        const at = validPlacement(placements[line], words.length, chords.length) ?? defaultPlacement(words.length, chords.length);
        const drop = (word: number) => {
          if (!held || held.line !== li) return;
          onChange({ ...placements, [line]: moveChord(at, held.chord, word) });
          setHeld(null);
        };
        const holding = held?.line === li;
        const chordButtons = (word: number) =>
          chords.map((c, ci) =>
            at[ci] === word ? (
              <button
                data-track='song-path.path-preview.held'
                key={ci}
                type='button'
                aria-pressed={holding && held.chord === ci}
                aria-label={`${c}, chord ${ci + 1} of ${chords.length}. ${holding && held.chord === ci ? "Picked up" : "Tap to move"}`}
                onClick={() => setHeld(holding && held.chord === ci ? null : { line: li, chord: ci })}
                className={cn(
                  "min-h-9 min-w-9 rounded-sm px-1.5 font-mono text-15 font-semibold transition-colors",
                  holding && held.chord === ci
                    ? "bg-primary-solid text-ink-on-primary"
                    : "bg-surface-overlay text-primary-text hover:bg-primary-solid/25"
                )}
                data-testid='preview-chord'
              >
                {c}
              </button>
            ) : null
          );
        return (
          <div key={`${li}-${line}`} className='flex flex-wrap items-end gap-x-2 gap-y-3' data-testid='preview-line'>
            {words.map((w, wi) => (
              <span key={wi} className='flex flex-col items-start gap-1'>
                <span className='flex min-h-9 gap-1'>{chordButtons(wi)}</span>
                <button
                  data-track='song-path.path-preview.drop'
                  type='button'
                  onClick={() => drop(wi)}
                  disabled={!holding}
                  aria-label={holding ? `Put ${chords[held.chord]} on "${w}"` : undefined}
                  className={cn(
                    "min-h-9 rounded-sm px-1 text-17 text-ink-primary",
                    holding ? "cursor-pointer outline-dashed outline-1 outline-line-strong hover:bg-primary-solid/20" : "cursor-default"
                  )}
                  data-testid='preview-word'
                >
                  {w}
                </button>
              </span>
            ))}
            {/* After the last word: where a chord goes to ring out the line. */}
            {(holding || at.some((w) => w === words.length)) && (
              <span className='flex flex-col items-start gap-1'>
                <span className='flex min-h-9 gap-1'>{chordButtons(words.length)}</span>
                <button
                  data-track='song-path.path-preview.end'
                  type='button'
                  onClick={() => drop(words.length)}
                  disabled={!holding}
                  aria-label={holding ? `Put ${chords[held.chord]} after the last word` : undefined}
                  className={cn(
                    "min-h-9 rounded-sm px-2 text-13 text-ink-muted",
                    holding ? "outline-dashed outline-1 outline-line-strong hover:bg-primary-solid/20" : "invisible"
                  )}
                  data-testid='preview-end'
                >
                  end
                </button>
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
