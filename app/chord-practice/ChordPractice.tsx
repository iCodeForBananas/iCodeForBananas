"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import BentoPageLayout from "@/app/components/BentoPageLayout";
import { Button } from "@/app/components/ui/button";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { shapeMidi, strum } from "@/app/lib/strum";
import { STANDARD_TUNING } from "@/app/lib/tunings";
import type { ChordShape } from "@/app/lib/chordShapes";
import PracticeDiagram from "./PracticeDiagram";
import {
  buildPool,
  CHORD_GROUPS,
  DEFAULT_GROUPS,
  FRET_RANGES,
  makeSession,
  ROUNDS,
  type PracticeChord,
  type FretRange,
  type GroupId,
  type Question,
} from "./lib/chordPractice";

const SETTINGS_KEY = "chord-practice-settings";

interface Settings {
  range: FretRange;
  groups: GroupId[];
}

const DEFAULT_SETTINGS: Settings = { range: 3, groups: DEFAULT_GROUPS };

const loadSettings = (): Settings => {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null");
    const range = FRET_RANGES.find((r) => r === raw?.range) ?? DEFAULT_SETTINGS.range;
    // Saves from before version 2 had add9 inside "sus".
    const migrate = raw?.v !== 2 && Array.isArray(raw?.groups) && raw.groups.includes("sus");
    const saved: string[] | null = Array.isArray(raw?.groups) ? [...raw.groups, ...(migrate ? ["add9"] : [])] : null;
    const groups = saved ? CHORD_GROUPS.map((g) => g.id).filter((id) => saved.includes(id)) : DEFAULT_SETTINGS.groups;
    return { range, groups };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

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
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...next, v: 2 }));
    } catch {
      // Private mode: the choice still holds for this visit.
    }
  };

  const pool = useMemo(() => buildPool(settings.range, settings.groups), [settings]);
  const start = () => setPhase({ name: "play", questions: makeSession(pool), index: 0, picks: [] });

  return (
    <BentoPageLayout title='Chord Practice'>
      <div className='flex-1 min-h-0 overflow-y-auto px-4 pb-6 sm:px-8'>
        <div className='min-h-full flex flex-col'>
          {phase.name === "setup" && <Setup settings={settings} onChange={update} pool={pool} onStart={start} />}
          {phase.name === "play" && (
            <Round
              key={phase.index}
              question={phase.questions[phase.index]}
              number={phase.index + 1}
              total={phase.questions.length}
              correct={phase.picks.filter((p, i) => p === phase.questions[i].answer).length}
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
  const toggleGroup = (id: GroupId) =>
    onChange({ ...settings, groups: settings.groups.includes(id) ? settings.groups.filter((g) => g !== id) : [...settings.groups, id] });

  const byGroup = CHORD_GROUPS.map((g) => ({ ...g, chords: pool.filter((c) => c.group === g.id) })).filter((g) => g.chords.length);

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
        <p className='text-sm font-semibold text-ink-muted uppercase tracking-wider mb-3'>Chords</p>
        <div className='flex flex-wrap gap-2'>
          {CHORD_GROUPS.map((g) => (
            <ToggleButton data-track='chord-practice.group' key={g.id} size='lg' pressed={settings.groups.includes(g.id)} onClick={() => toggleGroup(g.id)}>
              {g.label}
            </ToggleButton>
          ))}
        </div>
      </div>

      <div className='flex items-center gap-4'>
        <Button data-track='chord-practice.start' variant='primary' size='xl' disabled={pool.length < 4} onClick={onStart}>
          Start {ROUNDS} questions
        </Button>
        <span className='text-base text-ink-muted'>
          {pool.length < 4 ? "Pick more chords to start." : `${pool.length} grips in frets 0–${settings.range}`}
        </span>
      </div>

      <section data-track-view='chord-practice.study-sheet' aria-label='Chords in this range' className='flex flex-col gap-6 pt-2'>
        {byGroup.map((g) => (
          <div key={g.id}>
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

function Round({
  question,
  number,
  total,
  correct,
  maxFret,
  onNext,
  onQuit,
}: {
  question: Question;
  number: number;
  total: number;
  correct: number;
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
    const base = "flex flex-col items-center justify-center gap-1 rounded-xl border-2 bg-surface-raised p-4 transition-colors";
    if (!answered) return `${base} border-line-subtle hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus`;
    if (i === answer) return `${base} border-success`;
    if (i === pick) return `${base} border-danger`;
    return `${base} border-line-subtle opacity-50`;
  };

  return (
    <section data-track-view='chord-practice.round' className='flex-1 flex flex-col gap-6'>
      <div className='flex items-center justify-between text-lg text-ink-muted'>
        <span>
          Question {number} of {total}
        </span>
        <span>{correct} right</span>
        <Button data-track='chord-practice.quit' variant='ghost' size='lg' onClick={onQuit}>
          Quit
        </Button>
      </div>
      <div className='h-2.5 rounded-full bg-surface-sunken overflow-hidden'>
        <div className='h-full bg-primary-solid' style={{ width: `${((number - 1) / total) * 100}%` }} />
      </div>

      <div className='flex-1 flex flex-col items-center justify-center gap-4'>
        {kind === "name-it" ? (
          <>
            <p className='text-3xl'>What chord is this?</p>
            <PracticeDiagram shape={chord.shape} maxFret={maxFret} size={3.2} className='max-h-[40vh]' />
          </>
        ) : (
          <>
            <p className='text-3xl'>Which grip is</p>
            <p className='text-8xl font-bold'>{chord.name}</p>
          </>
        )}
      </div>

      <div className='grid grid-cols-2 gap-4 md:grid-cols-4'>
        {options.map((o, i) => (
          <button data-track='chord-practice.option' key={o.id} type='button' disabled={answered} onClick={() => choose(i)} className={optionClass(i)}>
            <span className='text-sm text-ink-muted'>{i + 1}</span>
            {kind === "name-it" ? <span className='text-5xl font-semibold py-10'>{o.name}</span> : <PracticeDiagram shape={o.shape} maxFret={maxFret} size={2.4} className='max-h-[32vh]' />}
            {answered && kind === "find-it" && <span className='text-xl font-semibold'>{o.name}</span>}
          </button>
        ))}
      </div>

      {answered && (
        <div className='flex flex-wrap items-center justify-between gap-3 min-h-16'>
          <p className={pick === answer ? "text-2xl text-success font-semibold" : "text-2xl text-danger font-semibold"}>
            {pick === answer ? "Right!" : `That's ${chord.name}.`}{" "}
            <span className='font-normal text-ink-muted'>({chord.label})</span>
          </p>
          <div className='flex gap-2'>
            <Button data-track='chord-practice.hear-it' variant='secondary' size='xl' onClick={() => play(chord.shape)} aria-label='Hear it again'>
              <Volume2 className='w-5 h-5' /> Hear it
            </Button>
            <Button data-track='chord-practice.next' variant='primary' size='xl' onClick={() => onNext(pick)} autoFocus>
              {number === total ? "See results" : "Next"}
            </Button>
          </div>
        </div>
      )}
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
