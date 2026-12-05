"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Select } from "@radix-ui/themes";
import { Mic, Square } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import { centsOff, detectPitch, median, midiName, nearestString } from "@/app/lib/pitch";
import { strum } from "@/app/lib/strum";
import { TUNINGS } from "@/app/lib/tunings";

/** Within this many cents a string reads as in tune. */
const IN_TUNE = 5;
/** The needle's full swing either way. */
const RANGE = 50;
const HISTORY = 5;
/** How long the last reading stays up after the string stops ringing. */
const HOLD_MS = 1200;

interface Reading {
  hz: number;
  /** Which string of the tuning this was measured against. */
  string: number;
  cents: number;
}

/** The needle's swing at full scale either way, in degrees. */
const SWING = 60;
/** The dial's pivot and radius, in the SVG's own units. */
const CX = 200;
const CY = 210;
const R = 180;

/** A point on the dial `cents` from centre, `r` out from the pivot. */
const onDial = (cents: number, r: number) => {
  const a = ((cents / RANGE) * SWING * Math.PI) / 180;
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)] as const;
};

const SERIF = { fontFamily: 'ui-serif, "Iowan Old Style", Georgia, "Times New Roman", serif' };

/** A note's letter and octave, apart, so the octave can sit small beside it. */
const splitName = (midi: number) => {
  const name = midiName(midi);
  return { letter: name.replace(/-?\d+$/, ""), octave: name.match(/-?\d+$/)?.[0] ?? "" };
};

/**
 * A tuner for the tuning the other guitar tools are set to, made to be read
 * at arm's length: one big note, a needle on a plain dial, two or three words.
 * Flat swings left, sharp right, and the needle and note go green in tune.
 * Tap a string to tune that one only (and hear it); otherwise it follows
 * whichever string is played.
 *
 * `embedded` is the tuner inside the header's dialog, which carries its own
 * title and padding.
 */
export default function Tuner({ embedded = false }: { embedded?: boolean }) {
  const { tuning, ready } = useGuitarSettings();
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [locked, setLocked] = useState<number | null>(null);

  const live = useRef({ midi: tuning.midi, locked });
  useEffect(() => {
    live.current = { midi: tuning.midi, locked };
  }, [tuning.midi, locked]);

  const session = useRef<{ stop: () => void } | null>(null);

  const stop = useCallback(() => {
    session.current?.stop();
    session.current = null;
    setListening(false);
    setReading(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      // Voice-call processing off: noise suppression eats a decaying string.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Float32Array(analyser.fftSize);
      const recent: number[] = [];
      let lastHeard = 0;
      let raf = 0;

      const tick = (now: number) => {
        analyser.getFloatTimeDomainData(buffer);
        const hz = detectPitch(buffer, ctx.sampleRate);
        if (hz) {
          // A jump to another string starts a fresh average.
          if (recent.length && Math.abs(1200 * Math.log2(hz / median(recent))) > 80) recent.length = 0;
          recent.push(hz);
          if (recent.length > HISTORY) recent.shift();
          const steady = median(recent);
          const { midi, locked: lock } = live.current;
          const target = lock !== null ? { index: lock, cents: centsOff(steady, midi[lock]) } : nearestString(steady, midi);
          setReading({ hz: steady, string: target.index, cents: target.cents });
          lastHeard = now;
        } else if (now - lastHeard > HOLD_MS) {
          recent.length = 0;
          setReading(null);
        }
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
      setListening(true);
    } catch {
      setError("The microphone could not be opened. Allow it for this site and try again.");
    }
  }, []);

  useEffect(() => () => session.current?.stop(), []);

  if (!ready) return null;

  const cents = reading ? Math.max(-RANGE, Math.min(RANGE, reading.cents)) : 0;
  const inTune = !!reading && Math.abs(reading.cents) <= IN_TUNE;
  const target = reading ? tuning.midi[reading.string] : locked !== null ? tuning.midi[locked] : null;
  const verdict = !reading
    ? listening
      ? "Play a string"
      : ""
    : inTune
      ? "In tune"
      : reading.cents < 0
        ? "Tune up"
        : "Tune down";
  const note = target !== null ? splitName(target) : null;
  const tone = inTune ? "text-success" : reading ? "text-ink-primary" : "text-ink-muted";

  const [bandFrom, bandTo] = [onDial(-IN_TUNE, R), onDial(IN_TUNE, R)];
  const [arcFrom, arcTo] = [onDial(-RANGE, R), onDial(RANGE, R)];

  return (
    <div className={cn("mx-auto flex w-full max-w-3xl flex-col items-center", embedded ? "pb-2 pt-2" : "px-4 pb-8 pt-4 sm:px-6")}>
      <div className='flex w-full justify-end'>
        <Select.Root
          size='3'
          value={tuning.id}
          onValueChange={(v) => {
            setLocked(null);
            updateGuitarSettings({ tuningId: v });
          }}
        >
          <Select.Trigger variant='ghost' aria-label='Tuning' className='text-ink-muted' />
          <Select.Content position='popper'>
            {TUNINGS.map((t) => (
              <Select.Item key={t.id} value={t.id}>
                {t.name} <span className='text-ink-muted'>· {t.notes.join(" ")}</span>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </div>

      {!embedded && <h1 className='sr-only'>Tuner</h1>}

      <div className='flex w-full flex-col items-center gap-1' data-testid='tuner'>
        <div
          className={cn("leading-none transition-colors duration-150", tone)}
          style={{ ...SERIF, fontSize: embedded ? "clamp(5rem, 18vw, 7rem)" : "clamp(7rem, 26vw, 11rem)" }}
          data-testid='tuner-note'
        >
          {note ? note.letter : <span className='opacity-30'>–</span>}
          {note && <span className='ml-1 align-top text-[0.25em] text-ink-muted'>{note.octave}</span>}
        </div>

        {/* The dial: one hairline arc, five ticks, a band where it's in tune. */}
        <svg
          viewBox='0 0 400 230'
          className={cn("w-full", embedded ? "max-w-sm" : "max-w-lg")}
          role='meter'
          aria-label='Tuning'
          aria-valuemin={-50}
          aria-valuemax={50}
          aria-valuenow={reading ? Math.round(cents) : undefined}
          aria-valuetext={verdict || "Not listening"}
        >
          <path
            d={`M ${arcFrom[0]} ${arcFrom[1]} A ${R} ${R} 0 0 1 ${arcTo[0]} ${arcTo[1]}`}
            fill='none'
            className='stroke-line-strong'
            strokeWidth={1.5}
          />
          <path
            d={`M ${bandFrom[0]} ${bandFrom[1]} A ${R} ${R} 0 0 1 ${bandTo[0]} ${bandTo[1]}`}
            fill='none'
            className='stroke-success'
            strokeWidth={8}
            strokeLinecap='round'
          />
          {[-50, -25, 0, 25, 50].map((c) => {
            const [x1, y1] = onDial(c, R + 6);
            const [x2, y2] = onDial(c, c === 0 ? R - 26 : R - 14);
            return <line key={c} x1={x1} y1={y1} x2={x2} y2={y2} className='stroke-line-strong' strokeWidth={c === 0 ? 2 : 1.5} />;
          })}
          <text x={onDial(-RANGE, R + 4)[0] - 4} y={CY - 4} textAnchor='middle' className='fill-ink-muted' style={{ ...SERIF, fontSize: 26 }}>
            ♭
          </text>
          <text x={onDial(RANGE, R + 4)[0] + 4} y={CY - 4} textAnchor='middle' className='fill-ink-muted' style={{ ...SERIF, fontSize: 26 }}>
            ♯
          </text>
          <g
            style={{
              transform: `rotate(${(cents / RANGE) * SWING}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: "transform 120ms ease-out",
            }}
            className={cn("motion-reduce:transition-none", reading ? "opacity-100" : "opacity-25")}
            data-testid='tuner-needle'
          >
            <line
              x1={CX}
              y1={CY}
              x2={CX}
              y2={CY - R + 4}
              className={inTune ? "stroke-success" : "stroke-ink-primary"}
              strokeWidth={3}
              strokeLinecap='round'
            />
          </g>
          <circle cx={CX} cy={CY} r={7} className={inTune ? "fill-success" : "fill-ink-primary"} />
        </svg>

        <p
          className={cn("h-12 text-4xl transition-colors", inTune ? "text-success" : reading ? "text-ink-primary" : "text-ink-muted")}
          style={SERIF}
          aria-live='polite'
          data-testid='tuner-verdict'
        >
          {verdict}
        </p>

        {listening ? (
          <button
            type='button'
            onClick={stop}
            className='flex items-center gap-2 rounded-full px-4 py-2 text-ink-muted transition-colors hover:text-ink-primary'
          >
            <Square className='h-4 w-4' />
            Stop
          </button>
        ) : (
          <button
            type='button'
            onClick={() => void start()}
            aria-label='Start tuner'
            data-testid='tuner-start'
            className='flex h-24 w-24 items-center justify-center rounded-full bg-primary-solid text-ink-on-primary shadow-md transition-transform active:scale-95'
          >
            <Mic className='h-10 w-10' />
          </button>
        )}
        {error && (
          <p className='max-w-sm text-center text-13 text-danger' role='alert'>
            {error}
          </p>
        )}
      </div>

      {/* The strings, low to high: just their notes. Tap one to tune only it. */}
      <div className={cn("flex w-full max-w-lg justify-between", embedded ? "mt-4" : "mt-8")} role='group' aria-label='Strings'>
        {tuning.midi.map((midi, i) => {
          const active = reading?.string === i;
          const isLocked = locked === i;
          const { letter, octave } = splitName(midi);
          return (
            <button
              key={i}
              type='button'
              aria-pressed={isLocked}
              aria-label={`${midiName(midi)}${isLocked ? ", tuning only this string" : ""}`}
              onClick={() => {
                setLocked(isLocked ? null : i);
                if (!isLocked) strum([midi]);
              }}
              title={isLocked ? "Follow whichever string is played" : `Tune only this string, and hear ${midiName(midi)}`}
              className={cn(
                "flex min-h-16 min-w-12 flex-col items-center justify-center px-2 transition-colors duration-120 ease-ui motion-reduce:transition-none",
                active && inTune ? "text-success" : active ? "text-ink-primary" : isLocked ? "text-primary-text" : "text-ink-muted hover:text-ink-primary"
              )}
              data-testid='tuner-string'
            >
              <span className='text-4xl leading-none' style={SERIF}>
                {letter}
                <span className='text-[0.4em] align-top'>{octave}</span>
              </span>
              <span
                className={cn(
                  "mt-2 h-0.5 w-6 rounded-full transition-colors",
                  isLocked ? "bg-primary-solid" : active ? (inTune ? "bg-success" : "bg-ink-primary") : "bg-transparent"
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
