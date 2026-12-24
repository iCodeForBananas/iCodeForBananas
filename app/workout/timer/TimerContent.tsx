"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { formatRemaining } from "./format";

/** Rest periods between sets. 90 seconds and 1:30 are the same button. */
const PRESETS = [120, 90, 60, 30];

const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/** Approximate advance widths in em for Roboto Black, to size digits to fit. */
const textWidthEm = (text: string) => [...text].reduce((w, c) => w + (c === ":" ? 0.28 : 0.6), 0);

type WakeLockSentinelLike = { release: () => Promise<void> };

/**
 * A rest timer. Tapping a preset fills the screen with the countdown, turned
 * sideways on a phone held upright so the digits run along the long edge;
 * when it reaches zero it beeps, buzzes and returns to the presets.
 */
export default function TimerContent() {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const audioRef = useRef<AudioContext | null>(null);
  const wakeRef = useRef<WakeLockSentinelLike | null>(null);

  const stop = useCallback(() => {
    setEndAt(null);
    void wakeRef.current?.release().catch(() => {});
    wakeRef.current = null;
    try {
      screen.orientation?.unlock?.();
    } catch {}
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, []);

  const start = (seconds: number) => {
    setNow(Date.now());
    setEndAt(Date.now() + seconds * 1000);
    // The click is the user gesture these all need.
    try {
      audioRef.current ??= new AudioContext();
      void audioRef.current.resume();
    } catch {}
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinelLike> } })
      .wakeLock;
    void wl
      ?.request("screen")
      .then((s) => (wakeRef.current = s))
      .catch(() => {});
    const el = document.documentElement;
    void el
      .requestFullscreen?.({ navigationUI: "hide" })
      .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
      .catch(() => {});
  };

  useEffect(() => {
    if (endAt === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [endAt]);

  // Done: signal and go back to the presets.
  useEffect(() => {
    if (endAt === null || now < endAt) return;
    const ctx = audioRef.current;
    if (ctx) {
      [0, 0.25, 0.5].forEach((t) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.4, ctx.currentTime + t);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + t);
        osc.stop(ctx.currentTime + t + 0.2);
      });
    }
    navigator.vibrate?.([300, 120, 300, 120, 300]);
    stop();
  }, [now, endAt, stop]);

  // Leaving fullscreen (Back, Esc) cancels the countdown.
  useEffect(() => {
    if (endAt === null) return;
    let wasFull = false;
    const onChange = () => {
      if (document.fullscreenElement) wasFull = true;
      else if (wasFull) stop();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stop();
    document.addEventListener("fullscreenchange", onChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [endAt, stop]);

  useEffect(() => stop, [stop]);

  const remaining = endAt === null ? 0 : Math.max(0, Math.ceil((endAt - now) / 1000));
  const text = formatRemaining(remaining);
  const finalStretch = remaining <= 5;

  return (
    <main data-track-view='timer.rest-timer' className='mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col p-3 sm:p-6'>
      <h1 className='sr-only'>Rest timer</h1>
      {/* Four big targets that fill the screen at any size, phone or desktop. */}
      <div className='grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-3 sm:gap-6'>
        {PRESETS.map((s) => (
          <button
            data-track='timer.start'
            key={s}
            type='button'
            onClick={() => start(s)}
            className={cn(
              "flex min-h-0 items-center justify-center rounded-xl border border-line-subtle bg-surface-raised [container-type:size]",
              "font-black tabular-nums text-ink-primary",
              "transition-colors duration-120 ease-ui motion-reduce:transition-none hover:bg-surface-overlay active:bg-surface-overlay",
              focusRing
            )}
          >
            {/* The digits scale with the button: as large as fits either way. */}
            <span className='text-[min(40cqh,28cqw)] leading-none'>{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</span>
          </button>
        ))}
      </div>

      {endAt !== null && (
        <div
          role='timer'
          aria-live='off'
          aria-label={`${text} remaining`}
          className='fixed inset-0 z-50 overflow-hidden bg-surface-base'
        >
          {/* Upright phone: turn the face sideways so the digits use the long edge. */}
          <div
            className={cn(
              "absolute left-1/2 top-1/2 h-dvh w-dvw -translate-x-1/2 -translate-y-1/2",
              "portrait:h-dvw portrait:w-dvh portrait:rotate-90",
              "flex items-center justify-center [container-type:size]"
            )}
          >
            <span
              className={cn(
                "select-none font-black leading-none tabular-nums",
                finalStretch ? "text-primary-text" : "text-ink-primary"
              )}
              style={{ fontSize: `min(82cqh, ${(94 / textWidthEm(text)).toFixed(2)}cqw)` }}
            >
              {text}
            </span>
            <button
              data-track='timer.stop-timer'
              type='button'
              onClick={stop}
              aria-label='Stop timer'
              className={cn(
                "absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full text-ink-muted",
                "hover:bg-surface-overlay hover:text-ink-primary",
                focusRing
              )}
            >
              <X className='h-6 w-6' />
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
