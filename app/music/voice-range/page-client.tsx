"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Text } from "@radix-ui/themes";
import { ArrowRight, Check, Headphones, HelpCircle, Mic, RotateCcw, SkipForward, Timer, Volume2 } from "lucide-react";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import ClientOnly from "@/app/lib/ClientOnly";
import { cn } from "@/app/lib/utils";
import { useInToolWindow } from "@/app/components/toolWindow/tools";
import { updateGuitarSettings } from "@/app/lib/guitarSettings";
import { detectPitch, median, midiName } from "@/app/lib/pitch";
import { strum } from "@/app/lib/strum";
import {
  accuracyFor,
  centsFromTarget,
  closestVoiceType,
  comfortableRange,
  describeSpan,
  heldPitch,
  hzToMidi,
  keyFits,
  matchTargets,
  pitchClassName,
  type KeyFit,
  type NoteRange,
} from "@/app/lib/voiceRange";

type Step = "intro" | "speak" | "low" | "high" | "match" | "result";
type MatchPhase = "playing" | "listening" | "heard";

/** What the four tests found. Saved, so the answer is still here next visit. */
interface Result {
  low: number;
  high: number;
  speaking: number | null;
  /** How far off each matched note was; null for one that was skipped. */
  cents: (number | null)[];
}

const STORE_KEY = "voice-range";
/** How long a note has to sit still before it counts as sung. */
const HOLD_MS = 400;
/** Voiced time the speaking test collects before it reads the middle of it. */
const SPEAK_MS = 2500;
/** The reference note rings this long before the microphone is believed again. */
const LISTEN_AFTER_MS = 1400;
/** A highest note this close to the lowest is a mistake, not a range. */
const MIN_SPAN = 5;

const STEPS: { id: Step; title: string; doing: string }[] = [
  { id: "speak", title: "Talk", doing: "Say a sentence or two in your normal voice." },
  { id: "low", title: "Go low", doing: "Sing \u201cah\u201d and slide down as far as feels okay." },
  { id: "high", title: "Go high", doing: "Sing \u201cah\u201d and slide up as far as feels okay." },
  { id: "match", title: "Copy notes", doing: "Hear a few notes and sing each one back." },
];

/** Plain words for the terms the results use, for anyone who has not met them. */
const GLOSSARY: [string, string][] = [
  ["Note names", "Notes are named with the letters A to G. The small number after the letter says which octave: bigger number, higher note. C4 is middle C on a piano."],
  ["Octave", "The jump from one note to the next note with the same letter, like C3 to C4. Most songs' melodies cover about one octave."],
  ["Half step", "The smallest step between two notes, one key on a piano. Twelve of them make an octave."],
  ["Cents", "A half step split into 100 tiny parts. Within 25 cents sounds in tune to most ears."],
  ["Key", "The home note a song is built around. Changing the key moves the whole song higher or lower without changing the tune."],
];

/** The steps of the test, as numbered dots with a label, the current one lit. */
function Stepper({ current }: { current: number }) {
  return (
    <ol className='flex w-full items-start justify-between gap-1' aria-label='Test progress'>
      {STEPS.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <li key={s.id} className='flex flex-1 flex-col items-center gap-1 text-center' aria-current={on ? "step" : undefined}>
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full text-13 font-semibold",
                done ? "bg-success text-ink-on-primary" : on ? "bg-primary-solid text-ink-on-primary" : "bg-surface-sunken text-ink-muted"
              )}
            >
              {done ? <Check className='h-4 w-4' /> : i + 1}
            </span>
            <span className={cn("text-12", on ? "font-semibold text-ink-primary" : "text-ink-muted")}>{s.title}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Plain-words answers to "what do these words mean?", folded away until asked for. */
function Glossary() {
  return (
    <details className='group rounded-md border border-line-subtle p-3 text-left' data-testid='voice-glossary'>
      <summary data-track='voice-range.glossary' className='flex cursor-pointer list-none items-center gap-2 text-13 font-semibold text-ink-primary'>
        <HelpCircle className='h-4 w-4 text-ink-muted' />
        New to this? What the words mean
      </summary>
      <dl className='mt-3 flex flex-col gap-2'>
        {GLOSSARY.map(([term, meaning]) => (
          <div key={term}>
            <dt className='text-13 font-semibold text-ink-primary'>{term}</dt>
            <dd className='text-13 text-ink-muted'>{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function readSaved(): Result | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as Partial<Result>;
    if (typeof r.low !== "number" || typeof r.high !== "number" || r.high <= r.low) return null;
    return { low: r.low, high: r.high, speaking: r.speaking ?? null, cents: Array.isArray(r.cents) ? r.cents : [] };
  } catch {
    return null;
  }
}

function save(result: Result): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(result));
  } catch {
    // Storage blocked: the result still shows for this visit.
  }
}

/** A note the way the tuner draws one: the letter large, the octave small beside it. */
function BigNote({ midi, muted }: { midi: number | null; muted?: boolean }) {
  const name = midi === null ? null : midiName(Math.round(midi));
  return (
    <div
      className={cn(
        "font-display text-[4.5rem] font-semibold leading-none tabular-nums transition-colors",
        muted || !name ? "text-ink-muted" : "text-ink-primary"
      )}
      data-testid='voice-note'
    >
      {name ? name.replace(/\d+$/, "") : "–"}
      {name && <span className='ml-1 align-top text-24 text-ink-muted'>{name.match(/\d+$/)?.[0]}</span>}
    </div>
  );
}

/**
 * The keyboard, flattened to a strip: C2 on the left, C6 on the right. Draws
 * whichever of the full range, the comfortable range, the speaking pitch and
 * the pitch being sung right now it is given.
 */
function RangeBar({
  full,
  comfort,
  speaking,
  live,
}: {
  full?: { low: number | null; high: number | null };
  comfort?: NoteRange;
  speaking?: number | null;
  live?: number | null;
}) {
  const marks = [full?.low, full?.high, speaking, live].filter((m): m is number => typeof m === "number");
  const min = Math.min(36, ...marks.map((m) => Math.floor(m / 12) * 12));
  const max = Math.max(84, ...marks.map((m) => Math.ceil(m / 12) * 12));
  const at = (m: number) => `${((m - min) / (max - min)) * 100}%`;
  const octaves: number[] = [];
  for (let m = min; m <= max; m += 12) octaves.push(m);
  const hasBand = full && full.low !== null && full.high !== null && full.high > full.low;

  return (
    <div className='w-full' data-testid='voice-bar'>
      <div className='relative h-10 overflow-hidden rounded-md bg-surface-sunken'>
        {octaves.map((m) => (
          <div key={m} className='absolute inset-y-0 w-px bg-line-strong/60' style={{ left: at(m) }} />
        ))}
        {hasBand && (
          <div
            className='absolute inset-y-2 rounded-sm bg-primary-solid/30'
            style={{ left: at(full.low!), width: `calc(${at(full.high!)} - ${at(full.low!)})` }}
            data-testid='voice-bar-full'
          />
        )}
        {comfort && (
          <div
            className='absolute inset-y-2 rounded-sm bg-success/70'
            style={{ left: at(comfort.low), width: `calc(${at(comfort.high)} - ${at(comfort.low)})` }}
            data-testid='voice-bar-comfort'
          />
        )}
        {!hasBand &&
          [full?.low, full?.high].map(
            (m, i) =>
              typeof m === "number" && (
                <div key={i} className='absolute inset-y-2 w-1 -translate-x-1/2 rounded-full bg-primary-solid' style={{ left: at(m) }} />
              )
          )}
        {typeof speaking === "number" && (
          <div
            className='absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-primary'
            style={{ left: at(speaking) }}
            title={`Speaking pitch ${midiName(speaking)}`}
          />
        )}
        {typeof live === "number" && (
          <div
            className='absolute inset-y-1 w-1.5 -translate-x-1/2 rounded-full bg-primary-solid transition-[left] duration-100 ease-ui motion-reduce:transition-none'
            style={{ left: at(Math.max(min, Math.min(max, live))) }}
            data-testid='voice-bar-live'
          />
        )}
      </div>
      <div className='relative mt-1 h-4 text-12 text-ink-muted'>
        {octaves.map((m, i) => (
          <span
            key={m}
            className={cn("absolute", i === 0 ? "" : i === octaves.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
            style={{ left: at(m) }}
          >
            {midiName(m)}
          </span>
        ))}
      </div>
    </div>
  );
}

const MAJOR_CHORDS: [number, string][] = [
  [0, ""],
  [7, ""],
  [9, "m"],
  [5, ""],
];
const MINOR_CHORDS: [number, string][] = [
  [0, "m"],
  [8, ""],
  [3, ""],
  [10, ""],
];
const chordsIn = (pc: number, shape: [number, string][]) => shape.map(([d, q]) => pitchClassName(pc + d) + q).join(" – ");

const FIT_WORD: Record<KeyFit["fit"], string> = { great: "Great fit", good: "Good fit", stretch: "A stretch" };

/** In a sentence: where a key's melody lands against the comfortable range. */
function fitSentence(fit: KeyFit, comfort: NoteRange): string {
  const below = Math.max(0, comfort.low - fit.melody.low);
  const above = Math.max(0, fit.melody.high - comfort.high);
  const semis = (n: number) => `${n} ${n === 1 ? "half step" : "half steps"}`;
  if (below && above) return `Reaches ${semis(below)} below and ${semis(above)} above your comfortable range.`;
  if (above) return `Reaches ${semis(above)} above your comfortable range.`;
  if (below) return `Reaches ${semis(below)} below your comfortable range.`;
  return fit.fit === "great"
    ? "Right in the middle of your comfortable range."
    : "Inside your comfortable range, a little off-centre.";
}

function Results({ result, onAgain }: { result: Result; onAgain: () => void }) {
  const router = useRouter();
  const full: NoteRange = { low: result.low, high: result.high };
  const comfort = comfortableRange(full);
  const voice = closestVoiceType(full);
  const fits = useMemo(() => keyFits(comfortableRange({ low: result.low, high: result.high })), [result.low, result.high]);
  const [picked, setPicked] = useState<number>(fits[0].pitchClass);
  const fit = fits.find((f) => f.pitchClass === picked) ?? fits[0];
  const best = fits.filter((f) => f.fit === "great");
  const headline = (best.length ? best : fits.slice(0, 3)).slice(0, 4).map((f) => pitchClassName(f.pitchClass));

  const sung = result.cents.filter((c): c is number => c !== null);
  const avg = sung.length ? sung.reduce((a, c) => a + Math.abs(c), 0) / sung.length : null;
  const lean = sung.length ? sung.reduce((a, c) => a + c, 0) / sung.length : 0;

  const open = (minor: boolean) => {
    updateGuitarSettings({ rootNote: pitchClassName(picked), chordType: minor ? "Minor" : "Major" });
    router.push("/music/progressions");
  };

  const name = pitchClassName(fit.pitchClass);
  const stats: [string, string, string][] = [
    ["Everything you can sing", `${midiName(full.low)} – ${midiName(full.high)}`, `From your lowest note to your highest: ${describeSpan(full.high - full.low).replace(/semitone/g, "half step")}.`],
    ["Where singing feels easy", `${midiName(comfort.low)} – ${midiName(comfort.high)}`, "Keep a song's melody in here and you can sing it all night."],
    ["Voice type", voice.name, `The closest of the usual choir parts. It usually covers ${midiName(voice.low)} – ${midiName(voice.high)}.`],
    [
      "Talking voice",
      result.speaking === null ? "Skipped" : midiName(result.speaking),
      result.speaking === null ? "" : "Where your voice rests. Verses sit easily just above it.",
    ],
    [
      "Singing in tune",
      avg === null ? "Skipped" : accuracyFor(avg).replace(/^./, (c) => c.toUpperCase()),
      avg === null
        ? ""
        : `On average ${Math.round(avg)} cents away from the note you heard${Math.abs(lean) > 15 ? `, usually a bit ${lean < 0 ? "low" : "high"}` : ""}.`,
    ],
  ];

  return (
    <>
      <Bento
        title='Your voice'
        actions={
          <Button data-track='voice-range.test-again' variant='ghost' size='sm' onClick={onAgain} data-testid='voice-again'>
            <RotateCcw className='h-3.5 w-3.5' />
            Test again
          </Button>
        }
      >
        <div className='flex flex-col gap-4' data-testid='voice-result'>
          <p className='text-17 text-ink-primary' data-testid='voice-summary'>
            You sound most like a <strong>{voice.name.toLowerCase()}</strong>. Songs feel easiest for you between{" "}
            <strong>{midiName(comfort.low)}</strong> and <strong>{midiName(comfort.high)}</strong>.
          </p>
          <RangeBar full={full} comfort={comfort} speaking={result.speaking} />
          <div className='flex flex-wrap gap-x-4 gap-y-1 text-12 text-ink-muted'>
            <span className='flex items-center gap-1.5'>
              <span className='h-2.5 w-2.5 rounded-sm bg-primary-solid/30' /> Everything you can sing
            </span>
            <span className='flex items-center gap-1.5'>
              <span className='h-2.5 w-2.5 rounded-sm bg-success/70' /> Easy zone
            </span>
            {result.speaking !== null && (
              <span className='flex items-center gap-1.5'>
                <span className='h-2.5 w-0.5 bg-ink-primary' /> Talking voice
              </span>
            )}
          </div>
          <dl className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            {stats.map(([label, value, note]) => (
              <div key={label} className='rounded-md border border-line-subtle p-3'>
                <dt className='text-12 uppercase tracking-wide text-ink-muted'>{label}</dt>
                <dd className='text-20 font-semibold text-ink-primary'>{value}</dd>
                {note && <dd className='text-13 text-ink-muted'>{note}</dd>}
              </div>
            ))}
          </dl>
          <Glossary />
        </div>
      </Bento>

      <Bento title='Keys that suit your voice'>
        <div className='flex flex-col gap-4'>
          <p className='text-17 text-ink-primary' data-testid='voice-headline'>
            Try writing or singing in <strong>{headline.join(", ").replace(/, ([^,]+)$/, " or $1")}</strong>. In those keys a
            typical melody sits right in your easy zone.
          </p>
          <div className='flex flex-wrap gap-x-4 gap-y-1 text-12 text-ink-muted'>
            <span className='flex items-center gap-1.5'>
              <span className='h-2.5 w-2.5 rounded-sm border border-success bg-success/20' /> Great: easy to sing
            </span>
            <span className='flex items-center gap-1.5'>
              <span className='h-2.5 w-2.5 rounded-sm border border-primary-solid/60 bg-primary-solid/10' /> Good: fine for most songs
            </span>
            <span className='flex items-center gap-1.5'>
              <span className='h-2.5 w-2.5 rounded-sm border border-line-subtle' /> Stretch: too high or low in places
            </span>
          </div>
          <p className='text-13 text-ink-muted'>Tap a key to see how a melody in it fits, and its main chords.</p>
          <div className='grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-12' role='group' aria-label='Keys'>
            {Array.from({ length: 12 }, (_, pc) => {
              const f = fits.find((k) => k.pitchClass === pc)!;
              const on = pc === picked;
              return (
                <button
                  data-track='voice-range.picked'
                  key={pc}
                  type='button'
                  aria-pressed={on}
                  onClick={() => setPicked(pc)}
                  title={FIT_WORD[f.fit]}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center rounded-md border transition-colors duration-120 ease-ui motion-reduce:transition-none",
                    f.fit === "great"
                      ? "border-success bg-success/20"
                      : f.fit === "good"
                        ? "border-primary-solid/60 bg-primary-solid/10"
                        : "border-line-subtle text-ink-muted hover:bg-surface-overlay",
                    on && "outline-solid outline-2 outline-offset-2 outline-focus"
                  )}
                  data-testid='voice-key'
                  data-fit={f.fit}
                >
                  <span className='text-17 font-semibold'>{pitchClassName(pc)}</span>
                  <span className='text-12 text-ink-muted'>{f.fit === "stretch" ? "stretch" : f.fit}</span>
                </button>
              );
            })}
          </div>

          <div className='rounded-md border border-line-subtle p-4' data-testid='voice-key-detail'>
            <div className='flex flex-wrap items-baseline gap-x-3'>
              <h2 className='font-display text-20 font-semibold text-ink-primary'>Key of {name}</h2>
              <span className={cn("text-13 font-semibold", fit.fit === "great" ? "text-success" : "text-ink-muted")}>
                {FIT_WORD[fit.fit]}
              </span>
            </div>
            <p className='mt-1 text-13 text-ink-muted'>
              {fit.shape === "tonic"
                ? `A melody that climbs from ${midiName(fit.tonic)} to the ${name} above it runs ${midiName(fit.melody.low)} to ${midiName(fit.melody.high)}.`
                : `A melody that circles ${midiName(fit.tonic)}, a fifth either side, runs ${midiName(fit.melody.low)} to ${midiName(fit.melody.high)}.`}{" "}
              {fitSentence(fit, comfort)}
            </p>
            <div className='mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {(
                [
                  ["major", MAJOR_CHORDS, false],
                  ["minor", MINOR_CHORDS, true],
                ] as const
              ).map(([mode, shape, minor]) => (
                <div key={mode} className='flex flex-col items-start gap-2'>
                  <div>
                    <div className='text-12 uppercase tracking-wide text-ink-muted'>
                      {name} {mode}
                    </div>
                    <div className='text-17 font-semibold text-ink-primary'>{chordsIn(fit.pitchClass, [...shape])}</div>
                  </div>
                  <Button data-track='voice-range.progressions-in' variant={minor ? "secondary" : "primary"} onClick={() => open(minor)} data-testid={`voice-open-${mode}`}>
                    Progressions in {name} {mode}
                    <ArrowRight className='h-4 w-4' />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <Text as='p' size='1' className='text-ink-muted'>
            Major (brighter) and minor (sadder) share a rating because the home note decides where a melody sits. The ratings
            assume a melody about an octave wide; if a chorus jumps higher, pick a key one or two steps lower. On guitar, a
            capo moves the chord shapes you know into the key your voice wants.
          </Text>
        </div>
      </Bento>
    </>
  );
}

/**
 * Four short tests at the microphone: where you speak, the lowest note you can
 * hold, the highest, and how closely you can sing back a note you hear. Out of
 * those come a range, the comfortable middle of it, and the keys in which a
 * melody lands there, which is the part a songwriter came for.
 */
function VoiceRangeTester() {
  // In a tool window the window's title bar names it, so the heading goes.
  const inWindow = useInToolWindow();
  const [initial] = useState(readSaved);
  const [result, setResult] = useState<Result | null>(initial);
  const [step, setStep] = useState<Step>(initial ? "result" : "intro");
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<number | null>(null);

  const [speakMs, setSpeakMs] = useState(0);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [low, setLow] = useState<number | null>(null);
  const [high, setHigh] = useState<number | null>(null);
  const [matchIndex, setMatchIndex] = useState(0);
  const [phase, setPhaseState] = useState<MatchPhase>("playing");
  const [matchCents, setMatchCents] = useState<(number | null)[]>([]);

  const session = useRef<{ stop: () => void } | null>(null);
  const handler = useRef<(midi: number | null, now: number) => void>(() => {});
  const recent = useRef<{ t: number; m: number }[]>([]);
  const lastVoiced = useRef(0);
  const speakSamples = useRef<number[]>([]);
  const speakTotal = useRef(0);
  const phaseRef = useRef<MatchPhase>("playing");
  const cents = useRef<(number | null)[]>([]);
  const timers = useRef<number[]>([]);

  const targets = useMemo(
    () => (low !== null && high !== null && high > low ? matchTargets(comfortableRange({ low, high })) : []),
    [low, high]
  );

  const setPhase = (p: MatchPhase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const closeMic = useCallback(() => {
    session.current?.stop();
    session.current = null;
    setLive(null);
  }, []);

  useEffect(
    () => () => {
      session.current?.stop();
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    []
  );

  const finish = () => {
    if (low === null || high === null) return;
    clearTimers();
    closeMic();
    const r: Result = { low, high, speaking, cents: [...cents.current] };
    save(r);
    setResult(r);
    setStep("result");
  };

  /** Sound a target, then start believing the microphone once it has rung out. */
  const playTarget = (midi: number) => {
    clearTimers();
    setPhase("playing");
    strum([midi]);
    later(() => {
      recent.current = [];
      setPhase("listening");
    }, LISTEN_AFTER_MS);
  };

  const goToMatch = (index: number) => {
    if (index >= targets.length) return finish();
    setMatchIndex(index);
    playTarget(targets[index]);
  };

  // What each frame of pitch means depends on the step, so the loop calls
  // through a ref that always holds this render's handler.
  useEffect(() => {
    handler.current = (midi, now) => {
      setLive(midi);
      if (midi === null) {
        if (now - lastVoiced.current > 250) recent.current = [];
        return;
      }
      const gap = now - lastVoiced.current;
      lastVoiced.current = now;
      recent.current.push({ t: now, m: midi });
      while (recent.current.length && now - recent.current[0].t > HOLD_MS) recent.current.shift();
      // Held: the window is nearly full of readings that agree.
      const held =
        now - recent.current[0].t >= HOLD_MS * 0.8
          ? heldPitch(
              recent.current.map((r) => r.m),
              6
            )
          : null;

      if (step === "speak" && speaking === null) {
        speakSamples.current.push(midi);
        speakTotal.current += Math.min(gap, 50);
        setSpeakMs(speakTotal.current);
        if (speakTotal.current >= SPEAK_MS) setSpeaking(Math.round(median(speakSamples.current)));
      } else if (step === "low" && held !== null) {
        const note = Math.round(held);
        setLow((prev) => (prev === null ? note : Math.min(prev, note)));
      } else if (step === "high" && held !== null) {
        const note = Math.round(held);
        setHigh((prev) => (prev === null ? note : Math.max(prev, note)));
      } else if (step === "match" && phaseRef.current === "listening" && held !== null) {
        cents.current[matchIndex] = centsFromTarget(held, targets[matchIndex]);
        setMatchCents([...cents.current]);
        setPhase("heard");
        later(() => goToMatch(matchIndex + 1), 1200);
      }
    };
  });

  const begin = async () => {
    setError(null);
    try {
      // Voice-call processing off: it flattens and gates exactly what is being measured.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);
      let raf = 0;
      const tick = (now: number) => {
        analyser.getFloatTimeDomainData(buffer);
        const hz = detectPitch(buffer, ctx.sampleRate);
        handler.current(hz ? hzToMidi(hz) : null, now);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      session.current = {
        stop: () => {
          cancelAnimationFrame(raf);
          stream.getTracks().forEach((t) => t.stop());
          void ctx.close();
        },
      };

      recent.current = [];
      speakSamples.current = [];
      speakTotal.current = 0;
      cents.current = [];
      setSpeakMs(0);
      setSpeaking(null);
      setLow(null);
      setHigh(null);
      setMatchCents([]);
      setMatchIndex(0);
      setStep("speak");
    } catch {
      setError("The microphone could not be opened. Allow it for this site and try again.");
    }
  };

  const cancel = () => {
    clearTimers();
    closeMic();
    setError(null);
    setStep(result ? "result" : "intro");
  };

  const redoSpeak = () => {
    speakSamples.current = [];
    speakTotal.current = 0;
    setSpeakMs(0);
    setSpeaking(null);
  };

  const acceptHigh = () => {
    if (low === null || high === null) return;
    if (high - low < MIN_SPAN) {
      setError(`${midiName(high)} is barely above your lowest note, ${midiName(low)}. Slide up from the middle of your voice and try again.`);
      setHigh(null);
      return;
    }
    setError(null);
    setStep("match");
    goToMatch(0);
  };

  const skipMatch = () => {
    cents.current[matchIndex] = null;
    setMatchCents([...cents.current]);
    goToMatch(matchIndex + 1);
  };

  const stepNumber = STEPS.findIndex((s) => s.id === step);
  const lastCents = matchCents[matchIndex];

  return (
    <div className={cn("flex w-full flex-1 flex-col gap-4 p-4", !inWindow && "sm:p-6")}>
      {!inWindow && <h1 className='font-display text-20 font-semibold text-ink-primary'>Voice Range</h1>}

      {/* The test's card takes the rest of the page, with its content in the middle. */}
      {step === "intro" && (
        <Bento className='flex flex-1 flex-col' bodyClassName='flex flex-1 flex-col justify-center'>
          <div className='flex flex-col items-center gap-5 py-4 text-center' data-testid='voice-intro'>
            <div className='flex max-w-xl flex-col gap-2'>
              <h2 className='font-display text-24 font-semibold text-ink-primary'>Find the notes your voice likes</h2>
              <Text as='p' size='3' className='text-ink-muted'>
                No music knowledge needed. Sing along with four quick steps and you will learn how low and high you can go,
                where singing feels easy, and which keys to pick for your songs.
              </Text>
            </div>
            <ol className='grid w-full grid-cols-1 gap-2 text-left sm:grid-cols-2 lg:grid-cols-4'>
              {STEPS.map((s, i) => (
                <li key={s.id} className='flex gap-3 rounded-md border border-line-subtle p-3'>
                  <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-solid text-13 font-semibold text-ink-on-primary'>
                    {i + 1}
                  </span>
                  <div>
                    <div className='text-15 font-semibold text-ink-primary'>{s.title}</div>
                    <div className='text-13 text-ink-muted'>{s.doing}</div>
                  </div>
                </li>
              ))}
            </ol>
            <ul className='flex flex-wrap justify-center gap-x-5 gap-y-2 text-13 text-ink-muted'>
              <li className='flex items-center gap-1.5'>
                <Timer className='h-4 w-4' /> About two minutes
              </li>
              <li className='flex items-center gap-1.5'>
                <Headphones className='h-4 w-4' /> Quiet room, headphones if you have them
              </li>
              <li className='flex items-center gap-1.5'>
                <Mic className='h-4 w-4' /> Hum a little first, and stop if anything hurts
              </li>
            </ul>
            <Button data-track='voice-range.start-the-test' variant='primary' size='xl' onClick={() => void begin()} data-testid='voice-start'>
              <Mic className='h-5 w-5' />
              Start
            </Button>
            <div className='w-full max-w-xl'>
              <Glossary />
            </div>
            {error && (
              <p className='text-13 text-danger' role='alert'>
                {error}
              </p>
            )}
          </div>
        </Bento>
      )}

      {stepNumber >= 0 && (
        <Bento
          className='flex flex-1 flex-col'
          bodyClassName='flex flex-1 flex-col justify-center'
          title={`Step ${stepNumber + 1} of ${STEPS.length}`}
          actions={
            <Button data-track='voice-range.cancel' variant='ghost' size='sm' onClick={cancel}>
              Cancel
            </Button>
          }
        >
          <div className='flex flex-col items-center gap-5 py-2 text-center' data-testid='voice-step' data-step={step}>
            <Stepper current={stepNumber} />
            {step === "speak" && (
              <>
                <Text as='p' size='3' className='max-w-xl text-ink-primary'>
                  {speaking === null
                    ? "Just talk in your everyday voice until the bar fills up. Count to ten, or say what you had for breakfast."
                    : "Got it. That is where your voice rests when you talk. Singing usually feels easiest a little above it."}
                </Text>
                <BigNote midi={speaking ?? live} muted={speaking === null} />
                <div
                  className='h-2 w-full max-w-sm overflow-hidden rounded-full bg-surface-sunken'
                  role='progressbar'
                  aria-label='Speech heard'
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(1, speakMs / SPEAK_MS) * 100)}
                >
                  <div
                    className='h-full bg-primary-solid transition-[width] duration-100 ease-ui motion-reduce:transition-none'
                    style={{ width: `${Math.min(1, speakMs / SPEAK_MS) * 100}%` }}
                  />
                </div>
                <div className='flex flex-wrap justify-center gap-2'>
                  {speaking !== null ? (
                    <>
                      <Button data-track='voice-range.redo' variant='secondary' size='lg' onClick={redoSpeak}>
                        <RotateCcw className='h-4 w-4' />
                        Redo
                      </Button>
                      <Button data-track='voice-range.next-lowest-note' variant='primary' size='lg' onClick={() => setStep("low")} data-testid='voice-next'>
                        Next: lowest note
                        <ArrowRight className='h-4 w-4' />
                      </Button>
                    </>
                  ) : (
                    <Button data-track='voice-range.skip' variant='secondary' size='lg' onClick={() => setStep("low")}>
                      <SkipForward className='h-4 w-4' />
                      Skip
                    </Button>
                  )}
                </div>
              </>
            )}

            {(step === "low" || step === "high") && (
              <>
                <Text as='p' size='3' className='max-w-xl text-ink-primary'>
                  {step === "low"
                    ? "Sing “ah” and slowly slide down, like a sigh. Stop at the lowest note that still sounds like a note, not a croak, and hold it for a second."
                    : "Sing “ah” and slowly slide up, like a siren. Stop at the highest note you could sing in a song without straining, and hold it for a second."}
                </Text>
                <BigNote midi={step === "low" ? low : high} />
                <Text size='2' className='h-5 text-ink-muted' data-testid='voice-live'>
                  {(step === "low" ? low : high) === null
                    ? live !== null
                      ? "Hearing you. Hold a note steady for a second."
                      : "Listening… start singing when you are ready."
                    : `Your ${step === "low" ? "lowest" : "highest"} note so far. Keep going, or tap the button when you are done.`}
                </Text>
                <RangeBar full={{ low, high }} speaking={speaking} live={live} />
                <div className='flex flex-wrap justify-center gap-2'>
                  <Button
                    data-track='voice-range.start-over'
                    variant='secondary'
                    size='lg'
                    disabled={(step === "low" ? low : high) === null}
                    onClick={() => (step === "low" ? setLow(null) : setHigh(null))}
                  >
                    <RotateCcw className='h-4 w-4' />
                    Start over
                  </Button>
                  <Button
                    data-track='voice-range.hear-it'
                    variant='secondary'
                    size='lg'
                    disabled={(step === "low" ? low : high) === null}
                    onClick={() => strum([(step === "low" ? low : high)!])}
                  >
                    <Volume2 className='h-4 w-4' />
                    Hear it
                  </Button>
                  <Button
                    data-track='voice-range.confirm-note'
                    variant='primary'
                    size='lg'
                    disabled={(step === "low" ? low : high) === null}
                    onClick={() => {
                      if (step === "low") {
                        recent.current = [];
                        setStep("high");
                      } else acceptHigh();
                    }}
                    data-testid='voice-next'
                  >
                    <Check className='h-4 w-4' />
                    {step === "low" ? "That's my lowest" : "That's my highest"}
                  </Button>
                </div>
              </>
            )}

            {step === "match" && (
              <>
                <Text as='p' size='3' className='max-w-xl text-ink-primary'>
                  Listen to the note, then sing the same note back on “ah” and hold it steady. Close is fine: this just checks how well you hear pitch.
                </Text>
                <BigNote midi={targets[matchIndex] ?? null} />
                <p
                  className={cn(
                    "h-6 text-17 font-semibold",
                    phase === "heard" && typeof lastCents === "number" && Math.abs(lastCents) <= 25
                      ? "text-success"
                      : phase === "playing"
                        ? "text-ink-muted"
                        : "text-ink-primary"
                  )}
                  aria-live='polite'
                  data-testid='voice-match-phase'
                >
                  {phase === "playing"
                    ? "Listen…"
                    : phase === "listening"
                      ? "Now sing it"
                      : typeof lastCents === "number"
                        ? Math.abs(lastCents) <= 25
                          ? "Spot on"
                          : `A little ${lastCents < 0 ? "low" : "high"} (${Math.round(Math.abs(lastCents))} cents)`
                        : ""}
                </p>
                <div className='flex gap-2' aria-label={`Note ${matchIndex + 1} of ${targets.length}`}>
                  {targets.map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "h-2.5 w-2.5 rounded-full",
                        i < matchIndex || (i === matchIndex && phase === "heard")
                          ? "bg-success"
                          : i === matchIndex
                            ? "bg-primary-solid"
                            : "bg-surface-sunken"
                      )}
                    />
                  ))}
                </div>
                <div className='flex flex-wrap justify-center gap-2'>
                  <Button data-track='voice-range.hear-it-again' variant='secondary' size='lg' disabled={phase === "heard"} onClick={() => playTarget(targets[matchIndex])}>
                    <Volume2 className='h-4 w-4' />
                    Hear it again
                  </Button>
                  <Button data-track='voice-range.skip-this-note' variant='secondary' size='lg' disabled={phase === "heard"} onClick={skipMatch}>
                    <SkipForward className='h-4 w-4' />
                    Skip this note
                  </Button>
                  <Button data-track='voice-range.finish-now' variant='ghost' size='lg' onClick={finish} data-testid='voice-finish'>
                    Finish now
                  </Button>
                </div>
              </>
            )}

            {error && (
              <p className='text-13 text-danger' role='alert'>
                {error}
              </p>
            )}
          </div>
        </Bento>
      )}

      {step === "result" && result && (
        <div className='grid gap-4 lg:grid-cols-2 lg:items-start'>
          <Results key={`${result.low}-${result.high}`} result={result} onAgain={() => void begin()} />
        </div>
      )}
      {step === "result" && error && (
        <p className='text-13 text-danger' role='alert'>
          {error}
        </p>
      )}
    </div>
  );
}

export default function VoiceRange() {
  return (
    <ClientOnly>
      <VoiceRangeTester />
    </ClientOnly>
  );
}
