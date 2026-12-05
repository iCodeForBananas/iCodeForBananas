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

/** Half the in-tune zone's width, as a percent of the band. */
const ZONE = (IN_TUNE / RANGE) * 50;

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

        {/* The band: flat on the left, sharp on the right, and the in-tune
            zone in the middle. Bring the marker into the zone and it lights. */}
        <div
          className={cn("w-full max-w-lg", embedded ? "py-4" : "py-8")}
          role='meter'
          aria-label='Tuning'
          aria-valuemin={-50}
          aria-valuemax={50}
          aria-valuenow={reading ? Math.round(cents) : undefined}
          aria-valuetext={verdict || "Not listening"}
        >
          <div className='relative h-16'>
            <div className='absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-surface-overlay' />
            {[-25, 25].map((c) => (
              <div
                key={c}
                className='absolute top-1/2 h-4 w-px -translate-y-1/2 bg-line-strong'
                style={{ left: `${50 + (c / RANGE) * 50}%` }}
              />
            ))}
            <div
              className={cn(
                "absolute inset-y-0 rounded-xl border-2 transition-[background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none",
                inTune ? "border-success bg-success/25 shadow-[0_0_32px_var(--color-success)]" : "border-line-strong bg-surface-base/40"
              )}
              style={{ left: `${50 - ZONE}%`, width: `${2 * ZONE}%` }}
              data-testid='tuner-band'
            />
            <div
              className={cn(
                "absolute inset-y-2 w-1.5 -translate-x-1/2 rounded-full transition-[left,background-color,opacity] duration-120 ease-out motion-reduce:transition-none",
                inTune ? "bg-success" : "bg-ink-primary",
                reading ? "opacity-100" : "opacity-0"
              )}
              style={{ left: `${50 + (cents / RANGE) * 50}%` }}
              data-testid='tuner-marker'
            />
          </div>
          <div className='mt-1 flex justify-between text-2xl text-ink-muted' style={SERIF} aria-hidden>
            <span>♭</span>
            <span>♯</span>
          </div>
        </div>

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
