"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input, InputSlot } from "@/app/components/ui/input";
import { DUMP_LABEL } from "./brainDump";
import { DELAY_DEFAULT, DELAY_KEY, DELAY_MAX, DELAY_MIN, DELAY_STEP, parseDelay } from "./voiceDelay";

/** The browser's speech recognizer, which TypeScript's DOM types don't carry. */
interface Recognizer {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognizerClass = new () => Recognizer;

const recognizerClass = (): RecognizerClass | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognizerClass; webkitSpeechRecognition?: RecognizerClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const noSubscribe = () => () => {};

/** A short, soft beep: the line was saved. Quiet enough not to read as speech. */
function beep(ctx: AudioContext | null) {
  if (!ctx) return;
  void ctx.resume().catch(() => {});
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.16);
}

type WakeLock = { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };

/** Keeps the screen on while `on`: a phone on a music stand shouldn't lock mid-thought. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    const lock = (navigator as Navigator & { wakeLock?: WakeLock }).wakeLock;
    if (!on || !lock) return;
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const acquire = () => {
      if (document.visibilityState !== "visible") return;
      lock.request("screen").then((s) => (cancelled ? void s.release() : (sentinel = s))).catch(() => {});
    };
    acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", acquire);
      void sentinel?.release();
    };
  }, [on]);
}

/**
 * Voice mode: talk, and every phrase lands as a line in the song's Brain Dump
 * section at the top, to be sorted into verses later. Nothing to type and
 * nothing to confirm, so it can stay on while playing. The browser's own
 * speech recognizer does the listening; it stops on its own after a pause,
 * so it is started again for as long as the mode is on.
 *
 * What the recognizer hears is held until the talking has paused for
 * the chosen delay (3 s unless changed in the banner, kept on this device),
 * so a breath mid-thought doesn't split a line, then saved
 * as one line with a beep to say so.
 */
export default function VoiceDump({
  onPhrase,
  floating = false,
}: {
  onPhrase: (phrase: string) => void;
  /** Float the listening strip at the screen's bottom-left, for a button that sits in a toolbar row with no room under it. */
  floating?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [count, setCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // When the held words save, while a pause is counting down.
  const [saveAt, setSaveAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  // The pause before saving, in seconds; the field's text is kept apart so
  // a half-typed "2." isn't rewritten under the cursor.
  const [delay, setDelay] = useState(DELAY_DEFAULT);
  const [delayText, setDelayText] = useState(String(DELAY_DEFAULT));
  const delayRef = useRef(DELAY_DEFAULT);
  useEffect(() => {
    let stored: number | null = null;
    try {
      stored = parseDelay(localStorage.getItem(DELAY_KEY));
    } catch {}
    if (stored === null) return;
    delayRef.current = stored;
    setDelay(stored); // eslint-disable-line react-hooks/set-state-in-effect -- read once after hydration
    setDelayText(String(stored));
  }, []);
  const changeDelay = (text: string) => {
    setDelayText(text);
    const n = parseDelay(text);
    if (n === null) return;
    delayRef.current = n;
    setDelay(n);
    try {
      localStorage.setItem(DELAY_KEY, String(n));
    } catch {}
  };
  // Asked after hydration: the server has no recognizer, and a button rendered
  // disabled there would stay disabled.
  const Recognizer = useSyncExternalStore(noSubscribe, recognizerClass, () => null);
  const wanted = useRef(false);
  const recognizer = useRef<Recognizer | null>(null);
  const phraseRef = useRef(onPhrase);
  useEffect(() => {
    phraseRef.current = onPhrase;
  }, [onPhrase]);

  const pending = useRef<string[]>([]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useWakeLock(listening);

  // Ticks the "Saving in 3" countdown.
  useEffect(() => {
    if (saveAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [saveAt]);

  const clearSaveTimer = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    setSaveAt(null);
  };

  /** Saves what's held as one line, and beeps. */
  const flush = () => {
    clearSaveTimer();
    const line = pending.current.join(" ").replace(/\s+/g, " ").trim();
    pending.current = [];
    if (!line) return;
    setHeard("");
    phraseRef.current(line);
    setCount((n) => n + 1);
    beep(audio.current);
  };

  const stop = () => {
    flush();
    wanted.current = false;
    recognizer.current?.stop();
    recognizer.current = null;
    setListening(false);
    setHeard("");
  };

  const start = () => {
    if (!Recognizer) return;
    setError(null);
    setCount(0);
    wanted.current = true;
    // Made here, inside the tap, so a phone lets it play later.
    if (!audio.current) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) audio.current = new Ctx();
    }
    void audio.current?.resume().catch(() => {});
    const run = () => {
      const r = new Recognizer();
      r.continuous = true;
      r.interimResults = true;
      r.lang = navigator.language || "en-US";
      r.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) {
            if (text.trim()) pending.current.push(text.trim());
          } else interim += text;
        }
        // Any sound restarts the pause; the countdown runs only once the
        // talking has stopped and something is waiting to be saved.
        clearSaveTimer();
        if (!interim.trim() && pending.current.length) {
          const ms = delayRef.current * 1000;
          const at = Date.now() + ms;
          setNow(Date.now());
          setSaveAt(at);
          saveTimer.current = setTimeout(flush, ms);
        }
        setHeard([...pending.current, interim.trim()].filter(Boolean).join(" "));
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
          wanted.current = false;
          setError(e.error === "audio-capture" ? "No microphone found." : "Microphone access was blocked. Allow it in the browser to use Voice.");
        }
        // "no-speech" and "network" just end this run; onend starts the next one.
      };
      r.onend = () => {
        if (wanted.current) run();
        else {
          flush();
          setListening(false);
          setHeard("");
        }
      };
      recognizer.current = r;
      try {
        r.start();
      } catch {
        // Already started: the running one carries on.
      }
    };
    run();
    setListening(true);
  };

  useEffect(
    () => () => {
      wanted.current = false;
      recognizer.current?.stop();
      if (saveTimer.current) clearTimeout(saveTimer.current);
      void audio.current?.close().catch(() => {});
    },
    [],
  );

  return (
    <>
      <Button
        data-track='songwriter.voice-dump.voice'
        variant={listening ? "danger" : "secondary"}
        size={floating ? "lg" : undefined}
        onClick={listening ? stop : start}
        disabled={!Recognizer}
        aria-pressed={listening}
        title={
          Recognizer
            ? listening
              ? "Stop Voice mode"
              : `Voice mode: talk, and what you say is written into [${DUMP_LABEL}] at the top of the song`
            : "Voice mode needs a browser with speech recognition, such as Chrome, Edge or Safari"
        }
      >
        {listening ? <MicOff className='w-4 h-4' /> : <Mic className='w-4 h-4' />}
        {listening ? "Stop voice" : "Voice"}
      </Button>
      {(listening || error) && (
        <div
          data-track-view='songwriter.voice-dump.banner'
          role='status'
          aria-live='polite'
          className={
            floating
              ? "fixed bottom-6 left-6 z-[60] flex w-[min(32rem,calc(100vw-3rem))] items-center gap-3 rounded-full border border-line-subtle bg-surface-overlay px-4 py-2 shadow-lg print:hidden max-sm:bottom-20"
              : "basis-full flex items-center gap-3 rounded-lg border border-line-subtle bg-surface-raised px-4 py-3"
          }
        >
          {error ? (
            <span className='text-danger'>{error}</span>
          ) : (
            <>
              <span className='relative flex h-3 w-3 shrink-0' aria-hidden>
                <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60 motion-reduce:animate-none' />
                <span className='relative inline-flex h-3 w-3 rounded-full bg-danger' />
              </span>
              <span className='min-w-0 flex-1 truncate'>
                {heard ? (
                  <span className='italic'>{heard}</span>
                ) : (
                  <span className='text-ink-muted'>
                    Listening. Just talk: each phrase goes into [{DUMP_LABEL}] at the top
                    {count > 0 ? ` (${count} ${count === 1 ? "line" : "lines"} so far)` : ""}.
                  </span>
                )}
              </span>
              {saveAt !== null && (
                <span className='shrink-0 tabular-nums text-ink-muted'>
                  Saving in {Math.max(0.1, Math.ceil((saveAt - now) / 100) / 10).toFixed(1)}
                </span>
              )}
              <label className='flex shrink-0 items-center gap-1.5 text-ink-muted'>
                <span className='max-sm:sr-only'>Save after</span>
                <Input
                  data-track='songwriter.voice-dump.save-delay'
                  size='1'
                  type='number'
                  inputMode='decimal'
                  min={DELAY_MIN}
                  max={DELAY_MAX}
                  step={DELAY_STEP}
                  value={delayText}
                  onChange={(e) => changeDelay(e.target.value)}
                  onBlur={() => setDelayText(String(delay))}
                  aria-label='Seconds of quiet before a line is saved'
                  className='w-20 tabular-nums'
                >
                  <InputSlot side='right'>s</InputSlot>
                </Input>
              </label>
            </>
          )}
        </div>
      )}
    </>
  );
}
