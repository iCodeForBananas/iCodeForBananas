"use client";

// The parts of the game screen Space Math and Letter Monster share: the
// flying-through-space background, the star bank, the session bar, the
// sounds and the right/wrong overlay.

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Star, Check, X } from "lucide-react";
import { Button } from "./Button";
import styles from "./space-math.module.css";

// crypto.randomUUID needs iOS 15.4; the app targets 15.0.
export function newSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// ─── Audio ────────────────────────────────────────────────────────────────────

// One shared context: iOS caps how many can exist, and only lets one start
// producing sound from inside a user gesture (every call here is one).
let audioCtx: AudioContext | null = null;

export const playSound = (type: "correct" | "incorrect" | "badge") => {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    audioCtx ??= new AC();
    const ctx = audioCtx;
    if (ctx.state === "suspended") void ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (type === "correct") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === "incorrect") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      osc.type = "square";
      osc.frequency.setValueAtTime(392, now);
      osc.frequency.setValueAtTime(523.25, now + 0.15);
      osc.frequency.setValueAtTime(659.25, now + 0.3);
      osc.frequency.setValueAtTime(783.99, now + 0.45);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
      gain.gain.setValueAtTime(0.1, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 1);
      osc.start(now);
      osc.stop(now + 1);
    }
  } catch (e) {
    console.error("Audio error", e);
  }
};

// ─── StarBank ─────────────────────────────────────────────────────────────────

// The earned stars, one per ten points. Sits in the game's header row, in
// the space the tool name would take (the site header already shows that);
// on a phone it drops to its own line under the controls.
export const StarBank = ({ score }: { score: number }) => (
  <div
    role='img'
    aria-label={`${Math.floor(score / 10)} stars`}
    className='order-last basis-full sm:order-none sm:basis-0 sm:flex-1 min-w-0 flex flex-wrap gap-2 content-start empty:hidden'
  >
    <AnimatePresence>
      {Array.from({ length: Math.floor(score / 10) }).map((_, i) => (
        <motion.div
          key={i}
          initial={{ scale: 0, rotate: -180, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
          className='w-5 h-5'
        >
          <Star className='w-5 h-5 text-primary-text fill-primary-text drop-shadow-sm' />
        </motion.div>
      ))}
    </AnimatePresence>
  </div>
);

// Empties the star bank. Lives with the game's other secondary controls.
export const ClearStarsButton = ({ onClear }: { onClear: () => void }) => (
  <Button data-track='space-math.game-chrome.clear' size='sm' variant='secondary' onClick={onClear} className='uppercase'>
    Clear
  </Button>
);

// ─── SessionProgressBar ───────────────────────────────────────────────────────

export const SESSION_GOAL = 20;

export const SessionProgressBar = ({ correct }: { correct: number }) => {
  const pct = Math.min((correct / SESSION_GOAL) * 100, 100);
  const isDone = correct >= SESSION_GOAL;
  return (
    <div className='w-full mb-2 shrink-0'>
      <div className='flex justify-between items-center mb-2 px-1'>
        <div className='flex items-center gap-2 text-xs font-bold text-ink-muted uppercase tracking-wider'>
          <Star className='w-3 h-3 text-primary-text fill-primary-text' />
          Session
        </div>
        <span className={`text-xs font-bold ${isDone ? "text-primary-text" : "text-ink-muted"}`}>
          {correct} / {SESSION_GOAL} correct
        </span>
      </div>
      <div className='w-full h-2.5 bg-surface-raised/80 rounded-full overflow-hidden border border-line-strong'>
        <motion.div
          className={`h-full rounded-full ${isDone ? "bg-primary-solid" : "bg-accent-solid"}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 80, damping: 15 }}
        />
      </div>
    </div>
  );
};

// ─── Static decorations (module-level so Math.random never runs during render) ─

/**
 * Flying through space: stars stream out from the center as if the ship is
 * moving forward, with soft nebulae drifting past behind them. Painted on a
 * canvas.
 *
 * Like the rest of this page, these colors are literal, not design-system
 * tokens — Space Math is meant to look like a fun kids' game, not match the
 * rest of the site, so it deliberately opts out of the shared palette
 * (see space-math.module.css for why that stays safe to do here).
 */
export function SpaceBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Each star sits in 3D: x/y spread around the ship's path, z = distance
    // ahead. Every frame z shrinks, so the star's projection slides outward
    // from the center and grows, and we draw a streak from where it was.
    type Star = { x: number; y: number; z: number; pz: number; tint: string };
    const DEPTH = 1000;
    const SPREAD = 1100;
    const TINTS = ["255,255,255", "255,255,255", "255,255,255", "190,215,255", "255,230,200"];
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const SPEED = reduceMotion ? 1.2 : 6; // depth units per frame at 60fps

    const newStar = (z = Math.random() * DEPTH): Star => ({
      // Spread wide enough that even the farthest stars cover the screen
      x: (Math.random() - 0.5) * 2 * SPREAD,
      y: (Math.random() - 0.5) * 2 * SPREAD,
      z,
      pz: z,
      tint: TINTS[Math.floor(Math.random() * TINTS.length)],
    });
    const stars: Star[] = Array.from({ length: 320 }, () => newStar());

    let dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(canvas!.offsetWidth * dpr);
      canvas!.height = Math.round(canvas!.offsetHeight * dpr);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const NEBULAE = [
      { cx: 0.15, cy: 0.4, rr: 0.5, rgb: "59,130,246", a: 0.09 },
      { cx: 0.85, cy: 0.2, rr: 0.42, rgb: "139,92,246", a: 0.08 },
      { cx: 0.55, cy: 0.85, rr: 0.36, rgb: "16,185,129", a: 0.05 },
    ];

    let animId = 0;
    let last = performance.now();
    let t = 0;

    function draw(now: number) {
      const w = canvas!.width;
      const h = canvas!.height;
      // Frame-rate independent: 1 = one 60fps frame. Capped so returning to
      // a background tab doesn't teleport every star.
      const step = Math.min((now - last) / (1000 / 60), 3);
      last = now;
      t += step;
      if (w === 0 || h === 0) { animId = requestAnimationFrame(draw); return; }

      ctx!.clearRect(0, 0, w, h);

      // Nebulae drift slowly outward too, so the whole scene feels in motion
      for (let k = 0; k < NEBULAE.length; k++) {
        const n = NEBULAE[k];
        const drift = 0.03 * Math.sin(t * 0.002 + k * 2);
        const gx = (n.cx + (n.cx - 0.5) * drift) * w;
        const gy = (n.cy + (n.cy - 0.5) * drift) * h;
        const gr = n.rr * Math.max(w, h) * (1 + drift);
        const g = ctx!.createRadialGradient(gx, gy, 0, gx, gy, gr);
        g.addColorStop(0, `rgba(${n.rgb},${n.a})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx!.fillStyle = g;
        ctx!.fillRect(0, 0, w, h);
      }

      const cx = w / 2;
      const cy = h / 2;
      const focal = Math.max(w, h) * 0.5;
      ctx!.lineCap = "round";
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        s.pz = s.z;
        s.z -= SPEED * step;
        if (s.z < 1) { stars[i] = newStar(DEPTH); continue; }
        const sx = cx + (s.x / s.z) * focal;
        const sy = cy + (s.y / s.z) * focal;
        if (sx < -50 || sx > w + 50 || sy < -50 || sy > h + 50) { stars[i] = newStar(DEPTH); continue; }
        const px = cx + (s.x / s.pz) * focal;
        const py = cy + (s.y / s.pz) * focal;
        const near = 1 - s.z / DEPTH; // 0 far .. 1 close
        const alpha = Math.min(1, 0.2 + near * 1.1);
        const width = (0.4 + near * 2.2) * dpr;
        ctx!.strokeStyle = `rgba(${s.tint},${alpha.toFixed(3)})`;
        ctx!.lineWidth = width;
        ctx!.beginPath();
        ctx!.moveTo(px, py);
        ctx!.lineTo(sx + 0.01, sy);
        ctx!.stroke();
      }

      animId = requestAnimationFrame(draw);
    }

    animId = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(animId); ro.disconnect(); };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
}

export const CONFETTI = Array.from({ length: 20 }, () => ({
  x: (Math.random() - 0.5) * 400,
  y: (Math.random() - 0.5) * 400,
  delay: Math.random() * 2,
}));

// Candy-bright, black-outlined answer tiles — deliberately not the shared
// design-system tokens (see space-math.module.css). Cycled by option index
// so the four tiles always read as distinct, playful choices rather than a
// wall of identical grey buttons.
export const OPTION_COLORS = [
  "bg-track-2",
  "bg-track-1",
  "bg-track-5",
  "bg-track-6",
];

export const CONFETTI_COLORS = ["bg-track-1", "bg-track-2", "bg-track-3", "bg-track-4", "bg-track-5", "bg-track-6"];

// The big tick or cross over the screen while the answer shows, with a ring
// that runs down the two seconds until the next question.
export function AnswerFeedback({ shown, isCorrect }: { shown: boolean; isCorrect: boolean | null }) {
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.5 }}
          className='fixed inset-0 flex items-center justify-center pointer-events-none z-50'
        >
          <div className='relative flex items-center justify-center'>
            {/* radial countdown ring */}
            <svg
              className='absolute'
              width='224'
              height='224'
              viewBox='0 0 224 224'
              style={{ transform: "rotate(-90deg)" }}
            >
              <circle
                cx='112'
                cy='112'
                r='104'
                fill='none'
                stroke='var(--ds-color-border-strong)'
                strokeWidth='14'
              />
              <motion.circle
                cx='112'
                cy='112'
                r='104'
                fill='none'
                stroke={isCorrect ? "var(--ds-color-success)" : "var(--ds-color-danger)"}
                strokeWidth='14'
                strokeLinecap='round'
                strokeDasharray={2 * Math.PI * 104}
                initial={{ strokeDashoffset: 0 }}
                animate={{ strokeDashoffset: 2 * Math.PI * 104 }}
                transition={{ duration: 2, ease: "linear" }}
              />
            </svg>
            <div
              className={`p-12 rounded-full shadow-overlay ${isCorrect ? "bg-success" : `bg-danger ${styles.shake}`}`}
            >
              {isCorrect ? (
                <Check className='w-32 h-32 text-ink-on-primary' />
              ) : (
                <X className='w-32 h-32 text-ink-on-primary' />
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
