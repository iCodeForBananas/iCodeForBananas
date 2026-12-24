"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { ChordShape } from "@/app/lib/chordShapes";
import type { GuitarTuning } from "@/app/lib/tunings";
import ChordDiagram from "@/app/components/ChordDiagram";
import { Button } from "@/app/components/ui/button";
import { bestFit } from "./playFit";
import { shapeMidi, strum } from "@/app/lib/strum";

interface PlayChord {
  roman: string;
  label: string;
  shape: ChordShape | null;
}

/**
 * The progression on its own, as large as the screen allows, for playing from
 * a tablet on a music stand: big chord shapes, big Prev / Next, a swipe to
 * change progression, and the screen kept awake while it is up.
 */
export default function PlayMode({
  name,
  pattern,
  keyLabel,
  position,
  chords,
  useFlats,
  tuning,
  onPrev,
  onNext,
  onExit,
}: {
  name: string;
  pattern: string;
  keyLabel: string;
  /** "3 of 120", where this one sits in the list being browsed. */
  position: string;
  chords: PlayChord[];
  useFlats: boolean;
  tuning: GuitarTuning;
  onPrev: () => void;
  onNext: () => void;
  onExit: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ cols: Math.min(chords.length, 4), zoom: 1.5 });

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setFit(bestFit(chords.length, el.clientWidth, el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [chords.length]);

  // Keep the screen on: a tablet that dims mid-song is the whole problem.
  useEffect(() => {
    type Sentinel = { release: () => Promise<void> };
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } })
      .wakeLock;
    if (!wakeLock) return;
    let sentinel: Sentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      wakeLock
        .request("screen")
        .then((s) => {
          if (cancelled) void s.release();
          else sentinel = s;
        })
        .catch(() => {});
    };
    acquire();
    // The lock drops whenever the tab is hidden; take it again on return.
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void sentinel?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      else if (e.key === "ArrowLeft") onPrev();
      else if (e.key === "ArrowRight") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit, onPrev, onNext]);

  // A horizontal swipe across the chords changes progression.
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  }, []);
  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = touchStart.current;
      touchStart.current = null;
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? onNext : onPrev)();
    },
    [onNext, onPrev]
  );

  return (
    <div
      data-track-view='progressions.play-mode.play-mode'
      className='fixed inset-0 z-50 flex flex-col bg-surface-base text-ink-primary'
      role='dialog'
      aria-modal='true'
      aria-label={`Play mode: ${name}`}
      data-testid='play-mode'
    >
      <div className='flex shrink-0 items-center gap-3 border-b border-line-subtle px-4 py-3 sm:px-6'>
        <div className='min-w-0 flex-1'>
          <p className='truncate font-display text-24 font-semibold' data-testid='play-name'>
            {name}
          </p>
          <p className='truncate text-15 text-ink-muted'>
            {keyLabel} · <span className='font-mono'>{pattern}</span> · {position}
          </p>
        </div>
        <Button data-track='progressions.play-mode.previous-progression' variant='secondary' size='xl' onClick={onPrev} aria-label='Previous progression' className='h-14'>
          <ChevronLeft className='h-6 w-6' />
          <span className='hidden sm:inline'>Prev</span>
        </Button>
        <Button data-track='progressions.play-mode.next-progression' variant='secondary' size='xl' onClick={onNext} aria-label='Next progression' className='h-14'>
          <span className='hidden sm:inline'>Next</span>
          <ChevronRight className='h-6 w-6' />
        </Button>
        <Button data-track='progressions.play-mode.exit-play-mode' variant='ghost' size='icon-xl' onClick={onExit} aria-label='Exit play mode' className='h-14 w-14'>
          <X className='h-6 w-6' />
        </Button>
      </div>

      <div
        ref={stageRef}
        className='min-h-0 flex-1 p-4 sm:p-6'
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div
          className='grid h-full w-full place-items-center'
          style={{ gridTemplateColumns: `repeat(${fit.cols}, minmax(0, 1fr))` }}
        >
          {chords.map((c, i) => (
            <div key={i} className='flex flex-col items-center' data-testid='play-chord'>
              {/* zoom, not transform: it scales the layout box too, so the grid
                  sizes around the enlarged diagram. A tap strums the chord. */}
              <div style={{ zoom: fit.zoom }}>
                <p className='mb-1 text-center text-12 font-semibold tracking-wider text-ink-muted'>{c.roman}</p>
                {c.shape ? (
                  <ChordDiagram
                    shape={c.shape}
                    label={c.label}
                    useFlats={useFlats}
                    tuning={tuning}
                    onPlay={() => c.shape && strum(shapeMidi(c.shape.frets, tuning.midi))}
                    fixedSize
                  />
                ) : (
                  <p className='px-4 py-8 text-center text-17 font-semibold'>{c.label}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
