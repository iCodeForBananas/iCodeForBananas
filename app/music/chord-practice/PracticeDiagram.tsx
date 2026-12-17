import type { ChordShape } from "@/app/lib/chordShapes";
import { STANDARD_TUNING } from "@/app/lib/tunings";
import { ROOTS } from "./lib/chordPractice";

const STRINGS = 6;
const GAP_X = 18;
const GAP_Y = 22;
const LEFT = 26;
const TOP = 22;

/**
 * A chord grip with the note each fretted string sounds, and no chord label,
 * so it can be a quiz question or a quiz answer. Up to the 5th fret it
 * is drawn from the nut, so where a grip sits is part of what is learned;
 * higher grips get a five-fret window marked with the fret it starts on.
 */
export default function PracticeDiagram({
  shape,
  maxFret,
  size = 1,
  className = "",
}: {
  shape: ChordShape;
  maxFret: number;
  size?: number;
  className?: string;
}) {
  const fretted = shape.frets.filter((f) => f > 0);
  const top = fretted.length ? Math.max(...fretted) : 0;
  const low = fretted.length ? Math.min(...fretted) : 1;
  const fromNut = maxFret <= 5 || top <= 5;
  const start = fromNut ? 1 : low;
  const rows = fromNut ? Math.max(maxFret <= 5 ? maxFret : 5, 3) : 5;

  const width = LEFT * 2 + GAP_X * (STRINGS - 1);
  const height = TOP + GAP_Y * rows + 10;
  const x = (s: number) => LEFT + s * GAP_X;
  const y = (row: number) => TOP + row * GAP_Y;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      // Fills its box, up to its full size, so a narrow screen shrinks it rather than overflowing.
      width='100%'
      style={{ maxWidth: width * size }}
      role='img'
      aria-label={`Chord grip ${shape.frets.map((f) => (f < 0 ? "x" : f)).join(" ")}`}
      className={`text-ink-primary ${className}`}
    >
      {/* Frets: the nut is thick when the window starts at it. */}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line
          key={`f${r}`}
          x1={x(0)}
          x2={x(STRINGS - 1)}
          y1={y(r)}
          y2={y(r)}
          stroke='currentColor'
          strokeWidth={r === 0 && fromNut ? 4 : 1}
          opacity={r === 0 && fromNut ? 1 : 0.45}
        />
      ))}
      {Array.from({ length: STRINGS }, (_, s) => (
        <line key={`s${s}`} x1={x(s)} x2={x(s)} y1={y(0)} y2={y(rows)} stroke='currentColor' strokeWidth={1} opacity={0.6} />
      ))}
      {!fromNut && (
        <text x={0} y={y(0) + GAP_Y / 2 + 4} fontSize={10} fill='currentColor' opacity={0.7}>
          {start}
        </text>
      )}
      {shape.frets.map((fret, s) => {
        if (fret < 0)
          return (
            <text key={s} x={x(s)} y={TOP - 7} fontSize={12} textAnchor='middle' fill='currentColor' opacity={0.6}>
              ×
            </text>
          );
        if (fret === 0)
          return <circle key={s} cx={x(s)} cy={TOP - 11} r={4.5} fill='none' stroke='currentColor' strokeWidth={1.3} />;
        const row = fret - start;
        const note = ROOTS[(STANDARD_TUNING.midi[s] + fret) % 12];
        return (
          <g key={s}>
            <circle cx={x(s)} cy={y(row) + GAP_Y / 2} r={7.5} fill='var(--color-primary-solid)' />
            <text x={x(s)} y={y(row) + GAP_Y / 2 + 3.5} fontSize={note.length > 1 ? 8 : 10} fontWeight={700} textAnchor='middle' fill='var(--color-ink-on-primary)'>
              {note}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
