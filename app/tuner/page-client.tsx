"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Select } from "@radix-ui/themes";
import { Mic, MicOff } from "lucide-react";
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

/** The meter's ticks, in cents: every 5 from flat to sharp. */
const TICKS = Array.from({ length: (2 * RANGE) / 5 + 1 }, (_, i) => -RANGE + i * 5);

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
 * title and padding, and starts listening as soon as it opens: the click that
 * opened it is the gesture the browser wants for the microphone.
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
    try {
      // Voice-call processing off: noise suppression eats a decaying string.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      setError(null);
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

  const autoStarted = useRef(false);
  useEffect(() => {
    if (!embedded || autoStarted.current) return;
    autoStarted.current = true;
    // Opening the microphone is the external system this effect syncs with;
    // start() only sets state once the browser has answered.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [embedded, start]);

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
  const centsLabel = reading ? `${reading.cents > 0 ? "+" : reading.cents < 0 ? "−" : ""}${Math.abs(Math.round(reading.cents))}` : "–";

  return (
    <div data-track-view='tuner.tuner' className={cn("mx-auto flex w-full max-w-3xl flex-col items-center", embedded ? "pt-2" : "px-4 pb-8 pt-4 sm:px-6")}>
      {!embedded && <h1 className='sr-only'>Tuner</h1>}

      <div className='flex w-full items-center justify-between gap-3'>
        {/* Listening state on the left, the tuning on the right. */}
        {listening ? (
          <button
            data-track='tuner.stop-listening'
            type='button'
            onClick={stop}
            aria-label='Stop listening'
            className='flex h-8 items-center gap-2 rounded-full bg-surface-overlay pl-3 pr-3.5 text-13 font-medium text-ink-primary transition-colors hover:bg-surface-raised'
          >
            <span className='relative flex h-2 w-2'>
              <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none' />
              <span className='relative inline-flex h-2 w-2 rounded-full bg-success' />
            </span>
            Listening
          </button>
        ) : (
          <span className='flex h-8 items-center gap-2 text-13 font-medium text-ink-muted'>
            <MicOff className='h-4 w-4' aria-hidden />
            Mic off
          </span>
        )}
        <Select.Root
          size='2'
          value={tuning.id}
          onValueChange={(v) => {
            setLocked(null);
            updateGuitarSettings({ tuningId: v });
          }}
        >
          <Select.Trigger variant='soft' color='gray' aria-label='Tuning' />
          <Select.Content position='popper'>
            {TUNINGS.map((t) => (
              <Select.Item key={t.id} value={t.id}>
                {t.name} <span className='text-ink-muted'>· {t.notes.join(" ")}</span>
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </div>

      <div
        className={cn(
          "mt-4 flex w-full flex-col items-center rounded-2xl border bg-surface-raised px-5 transition-colors duration-150 motion-reduce:transition-none",
          inTune ? "border-success/60" : "border-line-subtle",
          embedded ? "py-6" : "py-10"
        )}
        data-testid='tuner'
      >
        <div className='flex items-start' data-testid='tuner-note'>
          <span
            className={cn("font-semibold leading-none tracking-tight transition-colors duration-150", tone)}
            style={{ fontSize: embedded ? "clamp(4.5rem, 16vw, 6.5rem)" : "clamp(6rem, 22vw, 9rem)" }}
          >
            {note ? note.letter : "–"}
          </span>
          {note && <span className='ml-1 mt-2 text-20 font-medium text-ink-muted'>{note.octave}</span>}
        </div>

        <div className='mt-3 flex items-baseline gap-4 text-13 tabular-nums text-ink-muted'>
          <span>
            <span className={cn("text-16 font-semibold", tone)}>{centsLabel}</span> cents
          </span>
          <span aria-hidden>·</span>
          <span>{reading ? `${reading.hz.toFixed(1)} Hz` : "– Hz"}</span>
        </div>

        {/* The meter: a row of ticks, flat on the left and sharp on the right.
            The ticks between centre and the reading light up; inside the
            in-tune zone the centre glows green. */}
        <div
          className={cn("w-full max-w-lg", embedded ? "mt-6" : "mt-10")}
          role='meter'
          aria-label='Tuning'
          aria-valuemin={-50}
          aria-valuemax={50}
          aria-valuenow={reading ? Math.round(cents) : undefined}
          aria-valuetext={verdict || "Not listening"}
        >
          <div className='relative flex h-14 items-center justify-between'>
            {TICKS.map((t) => {
              const centre = t === 0;
              const lit = !!reading && !centre && Math.sign(t) === Math.sign(cents) && Math.abs(t) <= Math.abs(cents) + 2.5;
              return (
                <span
                  key={t}
                  className={cn(
                    "w-1 rounded-full transition-[background-color,height] duration-120 motion-reduce:transition-none",
                    centre ? "h-14" : t % 25 === 0 ? "h-9" : "h-6",
                    centre
                      ? inTune
                        ? "bg-success shadow-[0_0_16px_var(--color-success)]"
                        : "bg-line-strong"
                      : lit
                        ? "bg-ink-primary"
                        : "bg-line-subtle"
                  )}
                  data-testid={centre ? "tuner-band" : undefined}
                />
              );
            })}
            <span
              className={cn(
                "pointer-events-none absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-raised transition-[left,background-color,opacity] duration-120 ease-out motion-reduce:transition-none",
                inTune ? "bg-success" : "bg-ink-primary",
                reading ? "opacity-100" : "opacity-0"
              )}
              style={{ left: `${50 + (cents / RANGE) * 50}%` }}
              data-testid='tuner-marker'
            />
          </div>
          <div className='mt-2 flex justify-between text-12 font-medium text-ink-muted' aria-hidden>
            <span>Flat</span>
            <span>Sharp</span>
          </div>
        </div>

        <p
          className={cn("mt-4 h-7 text-20 font-semibold transition-colors", tone)}
          aria-live='polite'
          data-testid='tuner-verdict'
        >
          {verdict}
        </p>

        {!listening && (
          <button
            data-track='tuner.start-tuner'
            type='button'
            onClick={() => void start()}
            aria-label='Start tuner'
            data-testid='tuner-start'
            className='mt-2 flex h-11 items-center gap-2 rounded-full bg-primary-solid px-5 text-15 font-semibold text-ink-on-primary shadow-sm transition-[transform,background-color] hover:bg-primary-hover active:scale-95'
          >
            <Mic className='h-4 w-4' />
            Start listening
          </button>
        )}
        {error && (
          <p className='mt-3 max-w-sm text-center text-13 text-danger' role='alert'>
            {error}
          </p>
        )}
      </div>

      {/* The strings, low to high. Tap one to tune only it (and hear it). */}
      <div className='mt-4 grid w-full max-w-lg grid-cols-6 gap-2' role='group' aria-label='Strings'>
        {tuning.midi.map((midi, i) => {
          const active = reading?.string === i;
          const isLocked = locked === i;
          const { letter, octave } = splitName(midi);
          return (
            <button
              data-track='tuner.locked'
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
                "flex h-12 items-baseline justify-center rounded-xl border pt-3 text-17 font-semibold transition-colors duration-120 ease-ui motion-reduce:transition-none",
                isLocked
                  ? "border-primary-solid bg-primary-solid text-ink-on-primary"
                  : active && inTune
                    ? "border-success bg-success/15 text-success"
                    : active
                      ? "border-line-strong bg-surface-overlay text-ink-primary"
                      : "border-line-subtle text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
              )}
              data-testid='tuner-string'
            >
              {letter}
              <span className='ml-0.5 text-10 font-medium opacity-70'>{octave}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
