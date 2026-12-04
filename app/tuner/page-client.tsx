"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Select, Text } from "@radix-ui/themes";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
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

/**
 * A tuner for the tuning the other guitar tools are set to. It listens, finds
 * the pitch, and says which string that is and how far off: flat to the left,
 * sharp to the right, green in the middle. Tap a string to tune that one only
 * (and hear it); otherwise it follows whichever string is played.
 */
export default function Tuner() {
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
      : "Start the tuner, then play a string"
    : inTune
      ? "In tune"
      : reading.cents < 0
        ? "Too low: tune up"
        : "Too high: tune down";

  return (
    <div className='mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6'>
      <header className='flex flex-wrap items-center gap-3'>
        <h1 className='font-display text-20 font-semibold text-ink-primary'>Tuner</h1>
        <div className='ml-auto flex items-center gap-2'>
          <Text as='span' size='1' weight='bold' color='gray' className='uppercase tracking-wide'>
            Tuning
          </Text>
          <Select.Root
            size='3'
            value={tuning.id}
            onValueChange={(v) => {
              setLocked(null);
              updateGuitarSettings({ tuningId: v });
            }}
          >
            <Select.Trigger aria-label='Tuning' className='min-w-32' />
            <Select.Content position='popper'>
              {TUNINGS.map((t) => (
                <Select.Item key={t.id} value={t.id}>
                  {t.name} <span className='text-ink-muted'>· {t.notes.join(" ")}</span>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </div>
      </header>

      <Bento>
        <div className='flex flex-col items-center gap-5 py-4' data-testid='tuner'>
          <div className='flex flex-col items-center'>
            <div
              className={cn(
                "font-display text-[5.5rem] font-semibold leading-none tabular-nums transition-colors",
                !reading ? "text-ink-muted" : inTune ? "text-success" : "text-ink-primary"
              )}
              data-testid='tuner-note'
            >
              {target !== null ? midiName(target).replace(/\d+$/, "") : "–"}
              {target !== null && <span className='ml-1 align-top text-24 text-ink-muted'>{midiName(target).match(/\d+$/)?.[0]}</span>}
            </div>
            <Text size='2' className='h-5 tabular-nums text-ink-muted' data-testid='tuner-hz'>
              {reading ? `${reading.hz.toFixed(1)} Hz · ${reading.cents > 0 ? "+" : ""}${Math.round(reading.cents)} cents` : ""}
            </Text>
          </div>

          {/* The meter: flat on the left, sharp on the right, a green band where it is in tune. */}
          <div
            className='w-full max-w-xl'
            role='meter'
            aria-label='Tuning'
            aria-valuemin={-50}
            aria-valuemax={50}
            aria-valuenow={reading ? Math.round(cents) : undefined}
            aria-valuetext={verdict}
          >
            <div className='relative h-14 overflow-hidden rounded-md bg-surface-sunken'>
              <div
                className='absolute inset-y-0 bg-success/25'
                style={{ left: `${50 - (IN_TUNE / RANGE) * 50}%`, width: `${(IN_TUNE / RANGE) * 100}%` }}
              />
              {[-40, -30, -20, -10, 0, 10, 20, 30, 40].map((c) => (
                <div
                  key={c}
                  className={cn("absolute bottom-0 w-px bg-line-strong", c === 0 ? "top-0" : "top-1/2")}
                  style={{ left: `${50 + (c / RANGE) * 50}%` }}
                />
              ))}
              <div
                className={cn(
                  "absolute inset-y-1 w-1.5 -translate-x-1/2 rounded-full transition-[left,opacity] duration-100 ease-ui motion-reduce:transition-none",
                  inTune ? "bg-success" : "bg-primary-solid",
                  reading ? "opacity-100" : "opacity-0"
                )}
                style={{ left: `${50 + (cents / RANGE) * 50}%` }}
                data-testid='tuner-needle'
              />
            </div>
            <div className='mt-1 flex justify-between text-12 text-ink-muted'>
              <span>♭ flat</span>
              <span>sharp ♯</span>
            </div>
          </div>

          <p
            className={cn("text-17 font-semibold", inTune ? "text-success" : reading ? "text-ink-primary" : "text-ink-muted")}
            aria-live='polite'
            data-testid='tuner-verdict'
          >
            {verdict}
          </p>

          {listening ? (
            <Button variant='secondary' size='lg' onClick={stop}>
              <MicOff className='h-4 w-4' />
              Stop listening
            </Button>
          ) : (
            <Button variant='primary' size='xl' onClick={() => void start()} data-testid='tuner-start'>
              <Mic className='h-5 w-5' />
              Start tuner
            </Button>
          )}
          {error && (
            <p className='text-13 text-danger' role='alert'>
              {error}
            </p>
          )}
        </div>
      </Bento>

      <Bento title='Strings'>
        <div className='grid grid-cols-3 gap-2 sm:grid-cols-6' role='group' aria-label='Strings'>
          {tuning.midi.map((midi, i) => {
            const active = reading?.string === i;
            const isLocked = locked === i;
            return (
              <button
                key={i}
                type='button'
                aria-pressed={isLocked}
                onClick={() => {
                  setLocked(isLocked ? null : i);
                  if (!isLocked) strum([midi]);
                }}
                title={isLocked ? "Follow whichever string is played" : `Tune only this string, and hear ${midiName(midi)}`}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-md border transition-colors duration-120 ease-ui motion-reduce:transition-none",
                  active && inTune
                    ? "border-success bg-success/20"
                    : active
                      ? "border-primary-solid bg-primary-solid/15"
                      : isLocked
                        ? "border-primary-solid"
                        : "border-line-subtle hover:bg-surface-overlay"
                )}
                data-testid='tuner-string'
              >
                <span className='text-12 text-ink-muted'>{tuning.midi.length - i}</span>
                <span className='text-20 font-semibold'>{midiName(midi)}</span>
                {isLocked && <Volume2 className='h-3.5 w-3.5 text-primary-text' aria-label='Locked' />}
              </button>
            );
          })}
        </div>
        <Text as='p' size='1' className='mt-3 text-ink-muted'>
          It follows whichever string you play. Tap a string to tune only that one and hear its pitch; tap it again to
          release it. The tuning is shared with the other guitar tools.
        </Text>
      </Bento>
    </div>
  );
}
