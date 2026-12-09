"use client";

import { useState, useEffect, useRef, type KeyboardEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Rocket, Star, Trophy, ChevronRight, Sparkles, Check, X, BarChart3 } from "lucide-react";
import { Button } from "./Button";
import ProgressScreen from "./ProgressScreen";
import { loadProgress, recordAnswer, saveProgress } from "./lib/progressStore";
import styles from "./space-math.module.css";
import { findSkill } from "./lib/spaceMathSkills";
import {
  type TopicDef,
  type TopicRecord,
  DEFAULT_RECORD,
  advanceRecord,
  nextMomentum,
  normalizeRecords,
  selectTopic,
  tickTopics,
} from "./lib/spaceMathSchedule";
import { type FractionVisual, type Problem, buildProblem } from "./lib/spaceMathGenerator";

// The game screen. The scheduler (spaced-repetition records, topic ladder and
// in-round momentum) is in ./lib/spaceMathSchedule.ts, the skill list in
// ./lib/spaceMathSkills.ts and the question generator in
// ./lib/spaceMathGenerator.ts. Each answer is recorded on the device by
// ./lib/progressStore.ts; nothing leaves it.

function generateForTopic(topic: TopicDef, recentSignatures: string[] = []): Problem {
  let problem = buildProblem(topic.type, topic.min, topic.max);
  let attempts = 0;
  while (recentSignatures.includes(problem.signature) && attempts < 20) {
    problem = buildProblem(topic.type, topic.min, topic.max);
    attempts++;
  }
  return problem;
}

function recordQuestionProgress(
  topicKey: string,
  wasCorrect: boolean,
  records: Record<string, TopicRecord>,
  sessionId: string,
) {
  if (!findSkill(topicKey)) return;
  // The scheduler's `learned` flag: mastered right now (it can be lost after
  // repeated misses on review).
  const mastered = records[topicKey]?.learned ?? false;
  saveProgress(recordAnswer(loadProgress(), { skillId: topicKey, sessionId, correct: wasCorrect, mastered }));
}

// crypto.randomUUID needs iOS 15.4; the app targets 15.0.
function newSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

// ─── Audio ────────────────────────────────────────────────────────────────────

// One shared context: iOS caps how many can exist, and only lets one start
// producing sound from inside a user gesture (every call here is one).
let audioCtx: AudioContext | null = null;

const playSound = (type: "correct" | "incorrect" | "badge") => {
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

// ─── FractionShape ────────────────────────────────────────────────────────────

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

// Renders one fraction visual: a pie, a row of bar segments, or a grid of
// squares/dots, with `shaded` of `total` pieces filled in.
const FractionShape = ({ visual, size = 120 }: { visual: FractionVisual; size?: number }) => {
  const { shape, total, shaded } = visual;
  const fill = "var(--ds-color-primary-solid)";
  const empty = "color-mix(in oklab, var(--ds-color-text-primary) 15%, transparent)";
  const stroke = "var(--ds-color-text-muted)";

  if (shape === "circle") {
    const r = size / 2 - 4;
    const cx = size / 2;
    const cy = size / 2;
    const step = 360 / total;
    return (
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {Array.from({ length: total }, (_, i) => {
          const start = polarPoint(cx, cy, r, i * step);
          const end = polarPoint(cx, cy, r, (i + 1) * step);
          const largeArc = step > 180 ? 1 : 0;
          const d = `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
          return <path key={i} d={d} fill={i < shaded ? fill : empty} stroke={stroke} strokeWidth={2} />;
        })}
      </svg>
    );
  }

  if (shape === "bar") {
    const w = size * 1.6;
    const h = size * 0.55;
    const segW = w / total;
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        {Array.from({ length: total }, (_, i) => (
          <rect key={i} x={i * segW} y={0} width={segW} height={h} fill={i < shaded ? fill : empty} stroke={stroke} strokeWidth={2} />
        ))}
      </svg>
    );
  }

  // "square" (grid partition of a whole) and "set" (discrete dots) share a grid layout
  const cols = Math.ceil(Math.sqrt(total));
  const rows = Math.ceil(total / cols);
  const cell = size / Math.max(cols, rows);
  return (
    <svg width={cols * cell} height={rows * cell} viewBox={`0 0 ${cols * cell} ${rows * cell}`}>
      {Array.from({ length: total }, (_, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        const filled = i < shaded;
        if (shape === "set") {
          return (
            <circle
              key={i}
              cx={col * cell + cell / 2}
              cy={row * cell + cell / 2}
              r={cell * 0.35}
              fill={filled ? fill : empty}
              stroke={stroke}
              strokeWidth={2}
            />
          );
        }
        return (
          <rect
            key={i}
            x={col * cell + 2}
            y={row * cell + 2}
            width={cell - 4}
            height={cell - 4}
            fill={filled ? fill : empty}
            stroke={stroke}
            strokeWidth={2}
          />
        );
      })}
    </svg>
  );
};

// ─── ClockFace ────────────────────────────────────────────────────────────────

const ClockFace = ({ hour, minute, size = 150 }: { hour: number; minute: number; size?: number }) => {
  const c = size / 2;
  const r = c - 6;
  const ink = "var(--ds-color-text-primary)";
  const minuteTip = polarPoint(c, c, r * 0.82, minute * 6);
  const hourTip = polarPoint(c, c, r * 0.5, (hour % 12) * 30 + minute * 0.5);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role='img' aria-label='Analog clock'>
      <circle cx={c} cy={c} r={r} fill='var(--ds-color-surface-raised)' stroke={ink} strokeWidth={3} />
      {Array.from({ length: 12 }, (_, i) => {
        const p = polarPoint(c, c, r * 0.78, (i + 1) * 30);
        return (
          <text key={i} x={p.x} y={p.y} textAnchor='middle' dominantBaseline='central' fontSize={size * 0.1} fontWeight={700} fill={ink}>
            {i + 1}
          </text>
        );
      })}
      <line x1={c} y1={c} x2={hourTip.x} y2={hourTip.y} stroke={ink} strokeWidth={6} strokeLinecap='round' />
      <line x1={c} y1={c} x2={minuteTip.x} y2={minuteTip.y} stroke='var(--ds-color-primary-solid)' strokeWidth={3.5} strokeLinecap='round' />
      <circle cx={c} cy={c} r={5} fill={ink} />
    </svg>
  );
};

// ─── DataGraph ────────────────────────────────────────────────────────────────
// A picture graph (one dot per unit) or a horizontal bar graph with a scale.

const DataGraph = ({ graph }: { graph: NonNullable<Problem["graph"]> }) => {
  if (graph.kind === "line") return <LinePlot graph={graph} />;
  const maxVal = Math.max(...graph.rows.map(([, v]) => v));
  const scaleMax = Math.ceil(maxVal / 5) * 5;
  return (
    <div className='inline-block text-left text-ink-primary'>
      <div className='text-sm font-bold text-ink-muted mb-1'>{graph.title}</div>
      <table className='text-base sm:text-lg'>
        <tbody>
          {graph.rows.map(([label, value]) => (
            <tr key={label}>
              <td className='pr-3 font-semibold whitespace-nowrap'>{label}</td>
              <td className='py-0.5'>
                {graph.kind === "picture" ? (
                  <span className='tracking-widest text-primary-text' aria-label={`${value}`}>
                    {"●".repeat(value)}
                  </span>
                ) : (
                  <div className='relative h-5 w-48 sm:w-64 border-l-2 border-line-strong'>
                    <div className='h-full bg-primary-solid' style={{ width: `${(value / scaleMax) * 100}%` }} />
                  </div>
                )}
              </td>
            </tr>
          ))}
          {graph.kind === "bar" && (
            <tr>
              <td />
              <td>
                <div className='relative h-4 w-48 sm:w-64 text-xs text-ink-muted'>
                  {Array.from({ length: scaleMax / 5 + 1 }, (_, i) => (
                    <span key={i} className='absolute -translate-x-1/2' style={{ left: `${((i * 5) / scaleMax) * 100}%` }}>
                      {i * 5}
                    </span>
                  ))}
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

// ─── LinePlot ─────────────────────────────────────────────────────────────────
// A number line with one dot above a value for each object measured.

const LinePlot = ({ graph }: { graph: NonNullable<Problem["graph"]> }) => {
  const step = 44;
  const dot = 14;
  const maxCount = Math.max(1, ...graph.rows.map(([, c]) => c));
  const w = step * graph.rows.length + 20;
  const h = maxCount * (dot + 4) + 44;
  const ink = "var(--ds-color-text-primary)";
  const baseY = h - 28;
  return (
    <div className='inline-block text-ink-primary'>
      <div className='text-sm font-bold text-ink-muted mb-1'>{graph.title}</div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role='img' aria-label={graph.title}>
        <line x1={4} y1={baseY} x2={w - 4} y2={baseY} stroke={ink} strokeWidth={2} />
        {graph.rows.map(([label, count], i) => {
          const x = 10 + step * i + step / 2;
          return (
            <g key={label}>
              <line x1={x} y1={baseY - 5} x2={x} y2={baseY + 5} stroke={ink} strokeWidth={2} />
              <text x={x} y={baseY + 20} textAnchor='middle' fontSize={14} fontWeight={700} fill={ink}>
                {label}
              </text>
              {Array.from({ length: count }, (_, j) => (
                <circle key={j} cx={x} cy={baseY - 12 - j * (dot + 4)} r={dot / 2} fill='var(--ds-color-primary-solid)' />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// ─── RulerPicture ─────────────────────────────────────────────────────────────
// An object lying along a ruler, for reading its length.

const RulerPicture = ({ ruler }: { ruler: NonNullable<Problem["ruler"]> }) => {
  const unitPx = ruler.unit === "in" ? 26 : 20;
  const pad = 12;
  const w = ruler.max * unitPx + pad * 2;
  const ink = "var(--ds-color-text-primary)";
  const x = (n: number) => pad + n * unitPx;
  return (
    <svg width={w} height={92} viewBox={`0 0 ${w} 92`} role='img' aria-label={`An object lying along a ruler marked in ${ruler.unit}`} style={{ maxWidth: "100%" }}>
      <rect x={x(ruler.start)} y={8} width={(ruler.end - ruler.start) * unitPx} height={22} rx={11} fill='var(--ds-color-primary-solid)' />
      <rect x={pad - 6} y={38} width={w - 2 * pad + 12} height={46} rx={4} fill='var(--ds-color-surface-sunken)' stroke={ink} strokeWidth={1.5} />
      {Array.from({ length: ruler.max + 1 }, (_, i) => (
        <g key={i}>
          <line x1={x(i)} y1={38} x2={x(i)} y2={54} stroke={ink} strokeWidth={1.5} />
          <text x={x(i)} y={72} textAnchor='middle' fontSize={12} fontWeight={700} fill={ink}>
            {i}
          </text>
        </g>
      ))}
      <text x={w - pad} y={81} textAnchor='end' fontSize={9} fill='var(--ds-color-text-muted)'>
        {ruler.unit}
      </text>
    </svg>
  );
};

// ─── ShadeGrid ────────────────────────────────────────────────────────────────
// The real click-to-shade primitive: pie wedges / bar segments / grid cells /
// a set of dots, each one an independently tappable (and keyboard-operable)
// piece. Grading is immediate and permanent per tap, matching how every
// other question type in the game answers — tap, see the result — rather
// than a separate "toggle, then submit" flow: shading one cell too many
// (going past the target count) resolves the question wrong right then,
// the same as tapping a wrong multiple-choice button would.
function wedgePath(cx: number, cy: number, r: number, index: number, total: number): string {
  const step = 360 / total;
  const start = polarPoint(cx, cy, r, index * step);
  const end = polarPoint(cx, cy, r, (index + 1) * step);
  const largeArc = step > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

const SHADE_FILL = "var(--ds-color-primary-solid)";
const SHADE_EMPTY = "color-mix(in oklab, var(--ds-color-text-primary) 15%, transparent)";
const SHADE_STROKE = "var(--ds-color-text-muted)";

// Takes a `key` prop at the call site (not shown in this signature) set to
// something that changes per question — React remounts the whole
// component on a key change, which is what resets the shaded set between
// questions, rather than a useEffect reacting to a prop change.
//
// Grading: every question in the game gets exactly one answer, handled in
// handleAnswer, not here. Shading itself is freely correctable (tap a cell
// to shade it, tap again to unshade); only tapping Check submits the
// current count, via the same onComplete -> handleAnswer path every other
// question type answers through.
const ShadeGrid = ({
  shape,
  total,
  disabled,
  onComplete,
}: {
  shape: FractionVisual["shape"];
  total: number;
  disabled: boolean;
  onComplete: (shadedCount: number) => void;
}) => {
  const [shaded, setShaded] = useState<Set<number>>(new Set());

  const tap = (i: number) => {
    if (disabled) return;
    const next = new Set(shaded);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setShaded(next);
  };

  const cellA11y = (i: number) => ({
    role: "button" as const,
    tabIndex: disabled ? -1 : 0,
    "aria-label": `part ${i + 1} of ${total}${shaded.has(i) ? ", shaded" : ", not shaded"}`,
    "aria-pressed": shaded.has(i),
    onClick: () => tap(i),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        tap(i);
      }
    },
    style: { cursor: disabled ? "default" : "pointer", outline: "none" } as const,
  });

  const footer = (
    <div className="flex flex-col items-center gap-3 mt-3">
      <div className="text-center text-sm font-semibold text-ink-muted">
        {shaded.size} / {total} shaded
      </div>
      <Button variant="primary" size="xl" disabled={disabled} onClick={() => onComplete(shaded.size)}>
        Check
      </Button>
    </div>
  );

  if (shape === "circle") {
    const size = 280;
    const r = size / 2 - 6;
    const cx = size / 2;
    const cy = size / 2;
    return (
      <div>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {Array.from({ length: total }, (_, i) => (
            <path
              key={i}
              {...cellA11y(i)}
              d={wedgePath(cx, cy, r, i, total)}
              fill={shaded.has(i) ? SHADE_FILL : SHADE_EMPTY}
              stroke={SHADE_STROKE}
              strokeWidth={2}
            />
          ))}
        </svg>
        {footer}
      </div>
    );
  }

  if (shape === "bar") {
    const w = 320;
    const h = 110;
    const segW = w / total;
    return (
      <div>
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          {Array.from({ length: total }, (_, i) => (
            <rect
              key={i}
              {...cellA11y(i)}
              x={i * segW}
              y={0}
              width={segW}
              height={h}
              fill={shaded.has(i) ? SHADE_FILL : SHADE_EMPTY}
              stroke={SHADE_STROKE}
              strokeWidth={2}
            />
          ))}
        </svg>
        {footer}
      </div>
    );
  }

  // "square" (grid partition) and "set" (group of objects) share a grid layout
  const size = 260;
  const cols = Math.ceil(Math.sqrt(total));
  const rows = Math.ceil(total / cols);
  const cell = size / Math.max(cols, rows);
  const w = cols * cell;
  const h = rows * cell;
  return (
    <div>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        {Array.from({ length: total }, (_, i) => {
          const row = Math.floor(i / cols);
          const col = i % cols;
          const filled = shaded.has(i);
          if (shape === "set") {
            return (
              <circle
                key={i}
                {...cellA11y(i)}
                cx={col * cell + cell / 2}
                cy={row * cell + cell / 2}
                r={cell * 0.38}
                fill={filled ? SHADE_FILL : SHADE_EMPTY}
                stroke={SHADE_STROKE}
                strokeWidth={2}
              />
            );
          }
          return (
            <rect
              key={i}
              {...cellA11y(i)}
              x={col * cell + 3}
              y={row * cell + 3}
              width={cell - 6}
              height={cell - 6}
              fill={filled ? SHADE_FILL : SHADE_EMPTY}
              stroke={SHADE_STROKE}
              strokeWidth={2}
            />
          );
        })}
      </svg>
      {footer}
    </div>
  );
};

// ─── StarBank ─────────────────────────────────────────────────────────────────

const StarBank = ({ score, onClear }: { score: number; onClear: () => void }) => (
  <div className='w-full p-3 pl-3 flex items-start sm:items-center gap-4 z-50 relative min-h-[60px]'>
    <Button size='sm' variant='danger' onClick={onClear} className='shrink-0 uppercase bg-surface-base'>
      Clear
    </Button>
    <div className='flex flex-wrap gap-2 flex-1 content-start'>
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
  </div>
);

// ─── SessionProgressBar ───────────────────────────────────────────────────────

const SESSION_GOAL = 20;

const SessionProgressBar = ({ correct }: { correct: number }) => {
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
function SpaceBackground() {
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

const CONFETTI = Array.from({ length: 20 }, () => ({
  x: (Math.random() - 0.5) * 400,
  y: (Math.random() - 0.5) * 400,
  delay: Math.random() * 2,
}));

function readSave() {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(localStorage.getItem("space-math-save") ?? "null"); } catch { return null; }
}

// Candy-bright, black-outlined answer tiles — deliberately not the shared
// design-system tokens (see space-math.module.css). Cycled by option index
// so the four tiles always read as distinct, playful choices rather than a
// wall of identical grey buttons.
const OPTION_COLORS = [
  "bg-track-2",
  "bg-track-1",
  "bg-track-5",
  "bg-track-6",
];

const CONFETTI_COLORS = ["bg-track-1", "bg-track-2", "bg-track-3", "bg-track-4", "bg-track-5", "bg-track-6"];

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SpaceMathApp() {
  const [topicRecords, setTopicRecords] = useState<Record<string, TopicRecord>>(() => normalizeRecords(readSave()?.topicRecords));
  const [currentTopic, setCurrentTopic] = useState<TopicDef | null>(null);
  const [lastTopicKey, setLastTopicKey] = useState<string | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [recentSignatures, setRecentSignatures] = useState<string[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState<number>(() => readSave()?.score ?? 0);
  // Questions in a row answered right this round; sets how hard the next one may be
  const [momentum, setMomentum] = useState(0);
  const [gameState, setGameState] = useState<"start" | "playing" | "finale">("start");
  const [sessionId, setSessionId] = useState<string>(() => newSessionId());
  const [sessionTopicStats, setSessionTopicStats] = useState<Record<string, { correct: number; total: number }>>({});
  const [showProgress, setShowProgress] = useState(false);

  useEffect(() => {
    localStorage.setItem("space-math-save", JSON.stringify({ score, topicRecords }));
  }, [score, topicRecords]);

  // One answer per question: right or wrong, the next question follows.
  const handleAnswer = (answer: number | string) => {
    if (selectedAnswer !== null || !problem || !currentTopic) return;
    setSelectedAnswer(answer);
    const correct = answer === problem.answer;
    setIsCorrect(correct);
    playSound(correct ? "correct" : "incorrect");

    const capturedSigs = recentSignatures;
    const capturedTopic = currentTopic;
    const capturedTopicStats = sessionTopicStats;

    // Update records immediately so the POST carries accurate mastery state
    const updated = advanceRecord(topicRecords[capturedTopic.key] ?? DEFAULT_RECORD, correct);
    const ticked = tickTopics({ ...topicRecords, [capturedTopic.key]: updated }, capturedTopic.key);
    setTopicRecords(ticked);
    setLastTopicKey(capturedTopic.key);
    setSessionTopicStats({
      ...capturedTopicStats,
      [capturedTopic.key]: {
        correct: (capturedTopicStats[capturedTopic.key]?.correct ?? 0) + (correct ? 1 : 0),
        total: (capturedTopicStats[capturedTopic.key]?.total ?? 0) + 1,
      },
    });
    recordQuestionProgress(capturedTopic.key, correct, ticked, sessionId);

    const nextMomentumValue = nextMomentum(momentum, correct);
    setMomentum(nextMomentumValue);

    const nextSessionCorrect = sessionCorrect + (correct ? 1 : 0);
    if (correct) {
      setScore((s) => s + 10);
      setSessionCorrect(nextSessionCorrect);
    }

    setTimeout(() => {
      if (nextSessionCorrect >= SESSION_GOAL) {
        playSound("badge");
        setGameState("finale");
      } else {
        const next = selectTopic(ticked, capturedTopic.key, nextMomentumValue);
        setCurrentTopic(next);
        const p = generateForTopic(next, capturedSigs);
        setProblem(p);
        setRecentSignatures((prev) => [...prev.slice(-9), p.signature]);
      }
      setSelectedAnswer(null);
      setIsCorrect(null);
    }, 2000);
  };

  // Number keys 1..N pick the matching answer tile, left to right, top to
  // bottom. No dependency array: handleAnswer closes over the current state,
  // so the listener is rebound each render to always call the fresh one.
  useEffect(() => {
    if (gameState !== "playing" || !problem || problem.shadeTarget) return;
    const options = problem.options;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const index = Number(e.key) - 1;
      if (index >= options.length) return;
      e.preventDefault();
      handleAnswer(options[index]);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const startGame = () => {
    // Every round starts from zero momentum, so it opens on review and climbs
    const topic = selectTopic(topicRecords, lastTopicKey, 0);
    setCurrentTopic(topic);
    const p = generateForTopic(topic, []);
    setProblem(p);
    setRecentSignatures([p.signature]);
    setMomentum(0);
    setGameState("playing");
  };

  // "Reset" wipes the learning ladder, so it asks first: on an iPad a stray
  // tap from a kid is the likely way to hit it. The progress history the
  // parent view reads is kept either way.
  const resetGame = () => {
    if (!window.confirm("Start over from the beginning? This resets which skills are unlocked.")) return;
    setTopicRecords({});
    setCurrentTopic(null);
    setLastTopicKey(null);
    setSessionCorrect(0);
    setMomentum(0);
    setProblem(null);
    setSessionTopicStats({});
    setSessionId(newSessionId());
    setGameState("start");
  };

  const clearStars = () => {
    setScore(0);
  };

  const isThreeOptions = problem && problem.options.length === 3;

  return (
    <div className={`${styles.root} h-full bg-surface-sunken text-ink-primary relative flex flex-col overflow-hidden`}>
      <SpaceBackground />
      <StarBank score={score} onClear={clearStars} />
      <main className='relative z-10 w-full pt-[26px] sm:pt-[34px] px-[26px] sm:px-[34px] pb-[90px] sm:pb-[106px] flex flex-col items-center flex-1 min-h-0 overflow-hidden'>
        <div className='w-full flex justify-between items-center mb-3 sm:mb-4 shrink-0'>
          <div className='flex items-center gap-3'>
            <div className='p-2 bg-primary-solid rounded-md'>
              <Rocket className='w-5 h-5 sm:w-6 sm:h-6 text-ink-on-primary' />
            </div>
            <div>
              <h1 className='text-lg sm:text-xl font-bold tracking-tight'>Space Math</h1>
            </div>
          </div>
          <div className='flex items-center gap-2'>
            <Button size='sm' variant='secondary' onClick={() => setShowProgress(true)} className='uppercase'>
              <BarChart3 className='w-4 h-4' /> Progress
            </Button>
            <Button size='sm' variant='secondary' onClick={resetGame} className='uppercase'>
              Reset
            </Button>
          </div>
        </div>

        <AnimatePresence mode='wait'>
          {gameState === "start" && (
            <motion.div
              key='start'
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className='flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-6 sm:gap-8'
            >
              <div className='relative'>
                <motion.div
                  animate={{ y: [0, -20, 0], rotate: [0, 5, 0] }}
                  transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                >
                  <Rocket className='w-24 h-24 sm:w-28 sm:h-28 md:w-36 md:h-36 text-primary-text drop-shadow-lg' />
                </motion.div>
                <motion.div
                  className='absolute -bottom-4 -right-4'
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                >
                  <Sparkles className='w-10 h-10 sm:w-12 sm:h-12 text-primary-text' />
                </motion.div>
              </div>
              <div>
                <h2 className='text-3xl sm:text-4xl md:text-5xl font-black mb-3 sm:mb-4 text-primary-text'>
                  Ready for Launch?
                </h2>
              </div>
              <Button variant='primary' size='xl' onClick={startGame}>
                START MISSION <ChevronRight className='w-5 h-5' />
              </Button>
            </motion.div>
          )}

          {gameState === "playing" && problem && (
            <motion.div
              key='playing'
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className='w-full flex-1 min-h-0 flex flex-col items-center gap-3 sm:gap-4'
            >
              <SessionProgressBar correct={sessionCorrect} />
              <AnimatePresence>
                {selectedAnswer !== null && (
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
              <div className='w-full flex-1 min-h-0'>
                <div className='w-full h-full bg-surface-raised border border-line-subtle rounded-lg p-4 sm:p-6 relative overflow-hidden flex flex-col'>
                  <div className='text-center mb-2 sm:mb-3 shrink-0'>
                    <h2
                      className={`font-black mb-1 tracking-tight leading-snug break-words text-ink-primary ${
                        problem.question.length > 40 ? "text-xl sm:text-2xl md:text-3xl" : "text-3xl sm:text-4xl md:text-5xl"
                      }`}
                    >
                      {problem.question}
                    </h2>
                    {problem.visual && (
                      <div className='flex items-center justify-center gap-6 mt-2'>
                        {problem.visual.map((v, i) => (
                          <FractionShape key={i} visual={v} />
                        ))}
                      </div>
                    )}
                    {problem.clock && (
                      <div className='flex justify-center mt-2'>
                        <ClockFace hour={problem.clock.hour} minute={problem.clock.minute} />
                      </div>
                    )}
                    {problem.ruler && (
                      <div className='flex justify-center mt-2'>
                        <RulerPicture ruler={problem.ruler} />
                      </div>
                    )}
                    {problem.graph && (
                      <div className='flex justify-center mt-2'>
                        <DataGraph graph={problem.graph} />
                      </div>
                    )}
                  </div>
                  {problem.shadeTarget ? (
                    <div className='flex-1 min-h-0 flex flex-col items-center justify-center'>
                      <ShadeGrid
                        key={problem.id}
                        shape={problem.shadeTarget.shape}
                        total={problem.shadeTarget.total}
                        disabled={selectedAnswer !== null}
                        onComplete={(count) => handleAnswer(count)}
                      />
                    </div>
                  ) : (
                  <div className={`grid gap-2 sm:gap-3 flex-1 min-h-0 ${isThreeOptions ? "grid-cols-3" : "grid-cols-2"}`}>
                    {problem.options.map((opt, i) => {
                      const isSelected = selectedAnswer === opt;
                      const isRevealCorrect = selectedAnswer !== null && !isSelected && opt === problem.answer;
                      const colorClasses = isSelected
                        ? isCorrect
                          ? "bg-success"
                          : `bg-danger ${styles.shake}`
                        : isRevealCorrect
                          ? "bg-success"
                          : `${OPTION_COLORS[i % OPTION_COLORS.length]} hover:brightness-110`;
                      const optMatch = problem.optionsArePictures && problem.optionShape ? /^(\d+)\/(\d+)$/.exec(String(opt)) : null;
                      return (
                        <button
                          key={i}
                          disabled={selectedAnswer !== null}
                          onClick={() => handleAnswer(opt)}
                          aria-keyshortcuts={String(i + 1)}
                          className={`relative flex items-center justify-center rounded-md text-4xl sm:text-6xl md:text-8xl font-black text-ink-on-primary transition-all ${colorClasses}`}
                        >
                          <span
                            aria-hidden='true'
                            className='absolute top-1.5 left-2 sm:top-2 sm:left-3 text-sm sm:text-base font-bold opacity-70 leading-none'
                          >
                            {i + 1}
                          </span>
                          {optMatch ? (
                            <FractionShape
                              visual={{ shape: problem.optionShape!, total: Number(optMatch[2]), shaded: Number(optMatch[1]) }}
                              size={72}
                            />
                          ) : (
                            opt
                          )}
                        </button>
                      );
                    })}
                  </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {gameState === "finale" && (
            <motion.div
              key='finale'
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className='flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-6 sm:gap-8'
            >
              <div className='relative'>
                <motion.div
                  animate={{ scale: [1, 1.2, 1], rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Trophy className='w-36 h-36 sm:w-44 sm:h-44 md:w-56 md:h-56 text-primary-text drop-shadow-lg' />
                </motion.div>
                {CONFETTI.map((p, i) => (
                  <motion.div
                    key={i}
                    className={`absolute top-1/2 left-1/2 w-2 h-2 rounded-full ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`}
                    initial={{ x: 0, y: 0 }}
                    animate={{ x: p.x, y: p.y, opacity: 0, scale: 0 }}
                    transition={{ duration: 2, repeat: Infinity, delay: p.delay }}
                  />
                ))}
              </div>
              <div>
                <h2 className='text-4xl sm:text-5xl md:text-6xl font-black mb-3 sm:mb-4 text-primary-text animate-pulse'>
                  SESSION COMPLETE!
                </h2>
                <p className='text-2xl sm:text-3xl text-ink-muted'>
                  You answered <span className='text-ink-primary font-bold'>{SESSION_GOAL}</span> questions correctly!
                </p>
              </div>
              <div className='flex flex-col gap-4 items-center'>
                <Button variant='primary' size='xl' onClick={() => {
                    setSessionCorrect(0);
                    setSessionTopicStats({});
                    setSessionId(newSessionId());
                    setMomentum(0);
                    const next = selectTopic(topicRecords, lastTopicKey, 0);
                    setCurrentTopic(next);
                    const p = generateForTopic(next, []);
                    setProblem(p);
                    setRecentSignatures([p.signature]);
                    setGameState("playing");
                  }}>
                  KEEP GOING
                </Button>
                <Button variant='secondary' size='xl' onClick={resetGame}>
                  START OVER
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      {showProgress && <ProgressScreen onClose={() => setShowProgress(false)} />}
      {/* The glows hang off the edges, so they get their own clipping box:
          left loose, they make the game screen sideways-scrollable. */}
      <div className='absolute inset-0 overflow-hidden pointer-events-none'>
        <div className='absolute -bottom-20 -left-20 w-64 h-64 bg-track-2/20 rounded-full blur-3xl' />
        <div className='absolute -top-20 -right-20 w-80 h-80 bg-track-4/20 rounded-full blur-3xl' />
      </div>
    </div>
  );
}
