"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2, X } from "lucide-react";
import BentoPageLayout from "@/app/components/BentoPageLayout";
import { Button } from "@/app/components/ui/button";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { cn } from "@/app/lib/utils";
import { shapeMidi, strum } from "@/app/lib/strum";
import { STANDARD_TUNING } from "@/app/lib/tunings";
import type { ChordShape } from "@/app/lib/chordShapes";
import PracticeDiagram from "./PracticeDiagram";
import {
  ALL_TYPES,
  buildPool,
  DEFAULT_TYPES,
  FRET_RANGES,
  makeSession,
  ROOTS,
  ROUNDS,
  rowOf,
  TYPE_ROWS,
  type PracticeChord,
  type FretRange,
  type Question,
} from "./lib/chordPractice";

const SETTINGS_KEY = "chord-practice-settings";

interface Settings {
  range: FretRange;
  roots: string[];
  types: string[];
}

const DEFAULT_SETTINGS: Settings = { range: 3, roots: ROOTS, types: DEFAULT_TYPES };

/** Keeps the saved values that are still offered, in the order they are offered. */
const known = (saved: unknown, offered: string[], fallback: string[]) =>
  Array.isArray(saved) ? offered.filter((x) => saved.includes(x)) : fallback;

const loadSettings = (): Settings => {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    return {
      range: FRET_RANGES.find((r) => r === raw?.range) ?? DEFAULT_SETTINGS.range,
      roots: known(raw?.roots, ROOTS, DEFAULT_SETTINGS.roots),
      types: known(raw?.types, ALL_TYPES, DEFAULT_SETTINGS.types),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

/** Adds or removes one item, keeping the offered order. */
const toggle = (list: string[], item: string, offered: string[]) =>
  list.includes(item) ? list.filter((x) => x !== item) : offered.filter((x) => x === item || list.includes(x));

const play = (shape: ChordShape) => strum(shapeMidi(shape.frets, STANDARD_TUNING.midi));

type Phase = { name: "setup" } | { name: "play"; questions: Question[]; index: number; picks: number[] } | { name: "done"; questions: Question[]; picks: number[] };

/**
 * Chord Practice: pick how far up the neck to go, then twenty questions on the
 * chords that live there and nowhere past it. Half show a grip and ask its
 * name, half name a chord and ask for its grip. Rendered client-only (see
 * ChordPracticeClient), since the saved range is read while it renders.
 */
export default function ChordPractice() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [phase, setPhase] = useState<Phase>({ name: "setup" });

  const update = (next: Settings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // Private mode: the choice still holds for this visit.
    }
  };

  const pool = useMemo(() => buildPool(settings.range, settings.roots, settings.types), [settings]);
  // Everything within the frets: where wrong answers come from when the picks alone are too few.
  const range = useMemo(() => buildPool(settings.range), [settings.range]);
  const start = () => setPhase({ name: "play", questions: makeSession(pool, Math.random, ROUNDS, range), index: 0, picks: [] });

  return (
    // In a round the progress row says where you are; the title's room goes to the chord.
    <BentoPageLayout title='Chord Practice' hideTitle={phase.name === "play"}>
      <div className={cn("flex-1 min-h-0 overflow-y-auto px-4 pb-3 sm:px-8 sm:pb-6", phase.name === "play" && "px-3 pb-2 pt-1 sm:pt-4")}>
        {/* A round is held to the screen's height, so it never scrolls: the
            diagrams shrink to fit. Setup and results scroll as usual. */}
        <div className={phase.name === "play" ? "h-full flex flex-col" : "min-h-full flex flex-col"}>
          {phase.name === "setup" && <Setup settings={settings} onChange={update} pool={pool} onStart={start} />}
          {phase.name === "play" && (
            <Round
              key={phase.index}
              question={phase.questions[phase.index]}
              number={phase.index + 1}
              total={phase.questions.length}
              maxFret={settings.range}
              onNext={(pick) => {
                const picks = [...phase.picks, pick];
                if (phase.index + 1 >= phase.questions.length) setPhase({ name: "done", questions: phase.questions, picks });
                else setPhase({ ...phase, index: phase.index + 1, picks });
              }}
              onQuit={() => setPhase({ name: "setup" })}
            />
          )}
          {phase.name === "done" && (
            <Results questions={phase.questions} picks={phase.picks} maxFret={settings.range} onAgain={start} onSetup={() => setPhase({ name: "setup" })} />
          )}
        </div>
      </div>
    </BentoPageLayout>
  );
}

function Setup({ settings, onChange, pool, onStart }: { settings: Settings; onChange: (s: Settings) => void; pool: PracticeChord[]; onStart: () => void }) {
  const byRow = TYPE_ROWS.map((g) => ({ label: g.label, chords: pool.filter((c) => rowOf(c.type) === g.label) })).filter((g) => g.chords.length);
  const allRoots = settings.roots.length === ROOTS.length;

  return (
    <section data-track-view='chord-practice.setup' className='flex flex-col gap-8'>
      <p className='text-lg text-ink-muted'>
        Pick how far up the neck to go. Every question stays inside those frets, so you can master one zone before moving up.
      </p>

      <div>
        <p className='text-sm font-semibold text-ink-muted uppercase tracking-wider mb-3'>Up to fret</p>
        <div className='flex flex-wrap gap-2'>
          {FRET_RANGES.map((r) => (
            <ToggleButton data-track='chord-practice.range' key={r} size='xl' className='min-w-16' pressed={settings.range === r} onClick={() => onChange({ ...settings, range: r })}>
              {r}
            </ToggleButton>
          ))}
        </div>
      </div>

      <div>
        <div className='flex items-center gap-3 mb-3'>
          <p className='text-sm font-semibold text-ink-muted uppercase tracking-wider'>Roots</p>
          <Button data-track='chord-practice.all-roots' variant='ghost' size='sm' onClick={() => onChange({ ...settings, roots: allRoots ? [] : ROOTS })}>
            {allRoots ? "Clear" : "All"}
          </Button>
        </div>
        <div className='grid grid-cols-6 gap-2'>
          {ROOTS.map((r) => (
            <ToggleButton
              data-track='chord-practice.root'
              key={r}
              size='lg'
              className='w-full'
              pressed={settings.roots.includes(r)}
              onClick={() => onChange({ ...settings, roots: toggle(settings.roots, r, ROOTS) })}
            >
              {r}
            </ToggleButton>
          ))}
        </div>
      </div>

      <div>
        <p className='text-sm font-semibold text-ink-muted uppercase tracking-wider mb-3'>Chord types</p>
        <div className='flex flex-col gap-2'>
          {TYPE_ROWS.map((row) => (
            <div key={row.label} className='flex flex-wrap gap-2' role='group' aria-label={row.label}>
              {row.types.map((t) => (
                <ToggleButton
                  data-track='chord-practice.type'
                  key={t}
                  size='lg'
                  pressed={settings.types.includes(t)}
                  onClick={() => onChange({ ...settings, types: toggle(settings.types, t, ALL_TYPES) })}
                >
                  {t}
                </ToggleButton>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className='flex items-center gap-4'>
        <Button data-track='chord-practice.start' variant='primary' size='xl' disabled={pool.length === 0} onClick={onStart}>
          Start {ROUNDS} questions
        </Button>
        <span className='text-base text-ink-muted'>
          {pool.length === 0 ? "No chords in these frets. Pick more roots or types, or go higher." : `${pool.length} ${pool.length === 1 ? "grip" : "grips"} in frets 0–${settings.range}`}
        </span>
      </div>

      <section data-track-view='chord-practice.study-sheet' aria-label='Chords in this range' className='flex flex-col gap-6 pt-2'>
        {byRow.map((g) => (
          <div key={g.label}>
            <h2 className='text-lg font-semibold mb-3'>{g.label}</h2>
            <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8'>
              {g.chords.map((c) => (
                <button
                  data-track='chord-practice.study-chord'
                  key={c.id}
                  type='button'
                  onClick={() => play(c.shape)}
                  title={`${c.name}: ${c.label}. Tap to hear it.`}
                  className='flex flex-col items-center gap-1 rounded-lg border border-line-subtle bg-surface-raised p-3 hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus'
                >
                  <span className='text-xl font-semibold'>{c.name}</span>
                  <PracticeDiagram shape={c.shape} maxFret={settings.range} size={1.8} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
    </section>
  );
}

/** How long an answer stays up before the next question. */
const AUTO_ADVANCE_MS = 2000;

function Round({
  question,
  number,
  total,
  maxFret,
  onNext,
  onQuit,
}: {
  question: Question;
  number: number;
  total: number;
  maxFret: number;
  onNext: (pick: number) => void;
  onQuit: () => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const answered = pick !== null;
  const { chord, options, answer, kind } = question;

  const choose = useCallback(
    (i: number) => {
      if (pick !== null) return;
      setPick(i);
      play(chord.shape);
    },
    [pick, chord]
  );

  // Two seconds to take in the answer, then on to the next question on its
  // own. Next (or Enter) still skips the wait.
  const onNextRef = useRef(onNext);
  useEffect(() => {
    onNextRef.current = onNext;
  });
  useEffect(() => {
    if (pick === null) return;
    const t = window.setTimeout(() => onNextRef.current(pick), AUTO_ADVANCE_MS);
    return () => window.clearTimeout(t);
  }, [pick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= options.length) choose(n - 1);
      else if (pick !== null && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        onNext(pick);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, pick, onNext, options.length]);

  const optionClass = (i: number) => {
    const base = "relative flex min-h-0 flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-surface-raised p-1 transition-colors active:bg-surface-overlay sm:p-4";
    if (!answered) return `${base} border-line-subtle hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus`;
    if (i === answer) return `${base} border-success`;
    if (i === pick) return `${base} border-danger`;
    return `${base} border-line-subtle opacity-50`;
  };

  const feedback = answered && (
    <div className='flex h-full items-center justify-between gap-2'>
      <p className={cn("min-w-0 truncate text-xl font-semibold sm:text-2xl", pick === answer ? "text-success" : "text-danger")}>
        {pick === answer ? "Right!" : `That's ${chord.name}.`}{" "}
        <span className='hidden font-normal text-ink-muted sm:inline'>({chord.label})</span>
      </p>
      <div className='flex h-full shrink-0 gap-2'>
        <Button data-track='chord-practice.hear-it' variant='secondary' size='xl' className='h-full px-4' onClick={() => play(chord.shape)} aria-label='Hear it again'>
          <Volume2 className='w-6 h-6' /> <span className='hidden sm:inline'>Hear it</span>
        </Button>
        <Button data-track='chord-practice.next' variant='primary' size='xl' className='h-full px-6' onClick={() => onNext(pick)} autoFocus>
          {number === total ? "Results" : "Next"}
        </Button>
      </div>
    </div>
  );

  return (
    <section data-track-view='chord-practice.round' className='flex-1 min-h-0 flex flex-col gap-2 sm:gap-4'>
      {/* One slot for the question and then its answer, so nothing moves when you answer. */}
      <div className='h-14 shrink-0 sm:h-16'>
        {feedback || (
          <p className='flex h-full items-center justify-center text-xl sm:text-3xl'>{kind === "name-it" ? "What chord is this?" : "Which grip is"}</p>
        )}
      </div>

      {kind === "name-it" ? (
        // On a phone the grip takes the full width at its own shape, and the answers get the rest.
        <div className='w-full flex justify-center sm:flex-1 sm:min-h-0'>
          <PracticeDiagram shape={chord.shape} maxFret={maxFret} size={3.2} className='sm:h-full max-sm:h-auto max-sm:max-h-[42dvh] max-sm:max-w-none!' />
        </div>
      ) : (
        <p className='shrink-0 text-center text-6xl font-bold leading-none sm:flex-1 sm:flex sm:items-center sm:justify-center sm:text-8xl'>{chord.name}</p>
      )}

      {/* Big targets for a thumb: on a phone the four answers share what's left of the screen. */}
      <div
        className={cn(
          "grid grid-cols-2 gap-2 sm:gap-4 md:grid-cols-4",
          // Grips are wider than tall, so on a phone they stack one per row and fill it.
          kind === "find-it" ? "flex-1 min-h-0 max-sm:grid-cols-1 grid-rows-4 sm:grid-rows-2 md:grid-rows-1" : "max-sm:flex-1 max-sm:min-h-0 max-sm:grid-rows-2"
        )}
      >
        {options.map((o, i) => (
          <button data-track='chord-practice.option' key={o.id} type='button' disabled={answered} onClick={() => choose(i)} className={optionClass(i)}>
            {/* The key to press, for keyboards; a phone has none and needs the room. */}
            <span className='hidden text-sm text-ink-muted sm:block'>{i + 1}</span>
            {kind === "name-it" ? (
              <span className='text-[min(2.25rem,9vw)] font-semibold sm:text-5xl sm:py-10'>{o.name}</span>
            ) : (
              <div className='flex-1 min-h-0 w-full flex justify-center'>
                <PracticeDiagram shape={o.shape} maxFret={maxFret} size={2.4} className='h-full max-sm:max-w-none!' />
              </div>
            )}
            {answered && kind === "find-it" && <span className='text-lg font-semibold max-sm:absolute max-sm:right-3 max-sm:top-2 sm:text-xl'>{o.name}</span>}
          </button>
        ))}
      </div>

      {/* Progress along the bottom; the score waits for the end. */}
      <div className='flex shrink-0 items-center gap-2'>
        <div
          role='progressbar'
          aria-label='Progress'
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={number - 1}
          aria-valuetext={`Question ${number} of ${total}`}
          className='h-4 flex-1 rounded-full bg-surface-sunken overflow-hidden'
        >
          <div className='h-full rounded-full bg-primary-solid transition-[width] duration-200 ease-ui motion-reduce:transition-none' style={{ width: `${((number - 1) / total) * 100}%` }} />
        </div>
        <Button data-track='chord-practice.quit' variant='ghost' size='icon' onClick={onQuit} aria-label='Quit' title='Quit'>
          <X className='h-5 w-5' />
        </Button>
      </div>
    </section>
  );
}

function Results({
  questions,
  picks,
  maxFret,
  onAgain,
  onSetup,
}: {
  questions: Question[];
  picks: number[];
  maxFret: number;
  onAgain: () => void;
  onSetup: () => void;
}) {
  const missed = questions.filter((q, i) => picks[i] !== q.answer);
  const score = questions.length - missed.length;
  // One card per chord missed, however many times it came up.
  const toReview = [...new Map(missed.map((q) => [q.chord.id, q.chord])).values()];

  return (
    <section data-track-view='chord-practice.results' className='flex flex-col gap-6'>
      <div className='flex flex-col items-center gap-2 pt-4'>
        <p className='text-8xl font-bold'>
          {score}/{questions.length}
        </p>
        <p className='text-xl text-ink-muted'>
          {score === questions.length ? `Frets 0–${maxFret} are yours. Time to move up?` : `Frets 0–${maxFret}`}
        </p>
      </div>
      <div className='flex justify-center gap-3'>
        <Button data-track='chord-practice.play-again' variant='primary' size='xl' onClick={onAgain}>
          Play again
        </Button>
        <Button data-track='chord-practice.change-range' variant='secondary' size='xl' onClick={onSetup}>
          Change range
        </Button>
      </div>
      {toReview.length > 0 && (
        <div>
          <h2 className='text-lg font-semibold mb-3'>Review these</h2>
          <div className='grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 2xl:grid-cols-8'>
            {toReview.map((c) => (
              <button
                data-track='chord-practice.review-chord'
                key={c.id}
                type='button'
                onClick={() => play(c.shape)}
                title='Tap to hear it'
                className='flex flex-col items-center gap-1 rounded-lg border border-line-subtle bg-surface-raised p-3 hover:border-line-strong'
              >
                <span className='text-xl font-semibold'>{c.name}</span>
                <PracticeDiagram shape={c.shape} maxFret={maxFret} size={1.8} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
