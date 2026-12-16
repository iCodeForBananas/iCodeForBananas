"use client";

import { useState, useMemo } from "react";
import { Select, Slider } from "@radix-ui/themes";
import { Bento } from "@/app/components/ui/bento";
import { allNotes, getNoteAt } from "@/app/lib/music";
import { strum } from "@/app/lib/strum";
import { STANDARD_TUNING } from "@/app/lib/tunings";
const SCALE_TYPES: Record<string, { intervals: number[]; degrees: string[] }> = {
  "Major":            { intervals: [0, 2, 4, 5, 7, 9, 11], degrees: ["1","2","3","4","5","6","7"] },
  "Minor":            { intervals: [0, 2, 3, 5, 7, 8, 10], degrees: ["1","2","b3","4","5","b6","b7"] },
  "Pentatonic Major": { intervals: [0, 2, 4, 7, 9],        degrees: ["1","2","3","5","6"] },
  "Pentatonic Minor": { intervals: [0, 3, 5, 7, 10],       degrees: ["1","b3","4","5","b7"] },
  "Blues":            { intervals: [0, 3, 5, 6, 7, 10],    degrees: ["1","b3","4","b5","5","b7"] },
  "Dorian":           { intervals: [0, 2, 3, 5, 7, 9, 10], degrees: ["1","2","b3","4","5","6","b7"] },
  "Phrygian":         { intervals: [0, 1, 3, 5, 7, 8, 10], degrees: ["1","b2","b3","4","5","b6","b7"] },
  "Lydian":           { intervals: [0, 2, 4, 6, 7, 9, 11], degrees: ["1","2","3","#4","5","6","7"] },
  "Mixolydian":       { intervals: [0, 2, 4, 5, 7, 9, 10], degrees: ["1","2","3","4","5","6","b7"] },
  "Locrian":          { intervals: [0, 1, 3, 5, 6, 8, 10], degrees: ["1","b2","b3","4","b5","b6","b7"] },
};

// Every scale note is the brand colour; the root gets its own.
const ALL_FILL   = "var(--ds-color-primary-solid)";
const ALL_STROKE = "var(--ds-color-border-strong)";

// The root keeps one colour of its own: the counter-accent.
const ROOT_FILL         = "var(--ds-color-accent-solid)";
const ROOT_STROKE       = "var(--ds-color-text-primary)";
const ROOT_TEXT         = "var(--ds-color-text-on-primary)";

// The neck itself. A diagram of a fretboard rather than a picture of one: the
// board is the sunken plane, the nut is ink, the wires and strings are the two
// border weights, and the inlays are the plane the board sits on. Nothing here
// is wood-coloured, which is what lets the whole thing survive a theme flip.
const BOARD_BG     = "var(--ds-color-surface-sunken)";
const BOARD_FACE   = "var(--ds-color-surface-base)";
const BOARD_OPEN   = "var(--ds-color-surface-sunken)";
const NUT          = "var(--ds-color-text-primary)";
const FRET_WIRE    = "var(--ds-color-border-strong)";
const STRING       = "var(--ds-color-border-strong)";
const INLAY        = "var(--ds-color-border-subtle)";
const FRET_LABEL   = "var(--ds-color-text-muted)";

const FRET_MARKER_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const DOUBLE_MARKER_FRETS = new Set([12, 24]);
const STRING_THICKNESS = [1.8, 1.5, 1.2, 0.9, 0.75, 0.6]; // low E → high e

function lsGet(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  return localStorage.getItem(key) ?? fallback;
}


/**
 * `rootKey` and `tuning` are owned by the page so one set of settings drives
 * every panel — the scale has no root or tuning of its own to fall out of step
 * with the chords.
 */
export default function ScaleTool({
  rootKey,
  tuning,
  tuningMidi = STANDARD_TUNING.midi,
}: {
  rootKey: string;
  tuning: string[];
  /** The open strings' pitches, so a tapped note can sound. */
  tuningMidi?: number[];
}) {
  const [scaleType,  setScaleType]  = useState(() => lsGet("st-scale",  "Major"));
  const [numFrets,   setNumFrets]   = useState(() => parseInt(lsGet("st-frets", "15")));

  const scaleData = SCALE_TYPES[scaleType] ?? SCALE_TYPES["Major"];

  const scaleNotes = useMemo(() => {
    const ri = allNotes.indexOf(rootKey);
    if (ri < 0) return new Set<string>();
    return new Set(scaleData.intervals.map(n => allNotes[(ri + n) % 12]));
  }, [rootKey, scaleData]);

  const scaleNoteList = useMemo(() => {
    const ri = allNotes.indexOf(rootKey);
    if (ri < 0) return [];
    return scaleData.intervals.map((n, i) => ({
      note: allNotes[(ri + n) % 12],
      degree: scaleData.degrees[i],
    }));
  }, [rootKey, scaleData]);

  // Fretboard SVG constants
  const FW = 52;  // column width per fret
  const SH = 36;  // row height per string
  const LW = 44;  // left label width
  const HH = 30;  // header height (fret numbers)
  const PR = 16;  // right padding
  const PB = 12;  // bottom padding
  const DR = 12;  // dot radius

  const W = LW + (numFrets + 1) * FW + PR;
  const H = HH + 6 * SH + PB;

  // Center x of column (0 = open string, 1..n = fret n)
  const cx = (col: number) => LW + col * FW + FW / 2;
  // Center y of string row. Rows run the way the neck looks when you glance down
  // at it playing — the highest string on top, the lowest on the bottom — so
  // string 0 (the lowest) takes the last row.
  const cy = (s: number)   => HH + (tuning.length - 1 - s) * SH + SH / 2;

  const nutX = LW + FW;

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {/* Controls */}
      <div className="flex flex-wrap gap-4 items-end">
        <label className="flex flex-col gap-1" title="The type of scale — each scale has a unique pattern of notes that gives it a distinctive sound and mood">
          <span className="text-10 font-semibold uppercase tracking-wider text-ink-muted">
            Scale
          </span>
          <Select.Root value={scaleType} onValueChange={v => { setScaleType(v); localStorage.setItem("st-scale", v); }}>
            <Select.Trigger className="pointer-coarse:h-11 pointer-coarse:min-w-36 pointer-coarse:text-16" title="Choose a scale type — Major sounds bright and happy, Minor sounds darker, Pentatonic is great for beginners and soloing" />
            <Select.Content position="popper">
              {Object.keys(SCALE_TYPES).map(s => <Select.Item key={s} value={s} className="pointer-coarse:h-10 pointer-coarse:text-16">{s}</Select.Item>)}
            </Select.Content>
          </Select.Root>
        </label>

        <label className="flex flex-col gap-2" title="How many frets to display on the neck — drag to see more or fewer positions">
          <span className="text-10 font-semibold uppercase tracking-wider text-ink-muted">
            Frets: {numFrets}
          </span>
          <Slider
            min={3}
            max={24}
            value={[numFrets]}
            onValueChange={([v]) => {
              setNumFrets(v);
              localStorage.setItem("st-frets", String(v));
            }}
            aria-label="Frets shown"
            title="Drag to show more or fewer frets on the neck — higher frets = higher pitch"
            size="3"
            className="w-36 pointer-coarse:w-56 pointer-coarse:py-3"
          />
        </label>

      </div>

      {/* Fretboard */}
      <div className="overflow-x-auto rounded-lg" style={{ background: BOARD_BG }}>
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block" }}>
          {/* Background */}
          <rect width={W} height={H} fill={BOARD_BG} />

          {/* Fretboard body */}
          <rect x={LW} y={HH} width={(numFrets + 1) * FW + PR} height={6 * SH} fill={BOARD_FACE} />

          {/* Open string area (before nut) */}
          <rect x={LW} y={HH} width={FW} height={6 * SH} fill={BOARD_OPEN} />

          {/* Nut */}
          <line
            x1={nutX} y1={HH + 4}
            x2={nutX} y2={HH + 6 * SH - 4}
            stroke={NUT} strokeWidth={5} strokeLinecap="round"
          />

          {/* Fret wires */}
          {Array.from({ length: numFrets }, (_, i) => i + 1).map(fret => (
            <line
              key={fret}
              x1={LW + (fret + 1) * FW} y1={HH + 4}
              x2={LW + (fret + 1) * FW} y2={HH + 6 * SH - 4}
              stroke={FRET_WIRE} strokeWidth={1.5} strokeLinecap="round"
            />
          ))}

          {/* Position markers */}
          {FRET_MARKER_FRETS.filter(f => f <= numFrets).map(fret => {
            const x = cx(fret);
            return DOUBLE_MARKER_FRETS.has(fret) ? (
              <g key={fret}>
                <circle cx={x} cy={(cy(1) + cy(2)) / 2} r={4.5} fill={INLAY} />
                <circle cx={x} cy={(cy(3) + cy(4)) / 2} r={4.5} fill={INLAY} />
              </g>
            ) : (
              <circle key={fret} cx={x} cy={(cy(2) + cy(3)) / 2} r={4.5} fill={INLAY} />
            );
          })}

          {/* Strings */}
          {tuning.map((_, s) => (
            <line
              key={s}
              x1={LW} y1={cy(s)}
              x2={W - PR} y2={cy(s)}
              stroke={STRING} strokeWidth={STRING_THICKNESS[s]}
            />
          ))}

          {/* Note dots */}
          {tuning.map((openNote, s) =>
            Array.from({ length: numFrets + 1 }, (_, col) => {
              const note = getNoteAt(openNote, col);
              if (!scaleNotes.has(note)) return null;
              const isRoot = note === rootKey;
              const where = col === 0 ? ", open string" : `, fret ${col}`;
              const dotLabel = isRoot
                ? `Root note — ${note} (the home base of the ${rootKey} ${scaleType} scale)${where}`
                : `Scale note — ${note}${where}`;

              return (
                <g
                  data-track='scale-tool.tap-to-hear-it'
                  key={`${s}-${col}`}
                  onClick={() => tuningMidi[s] !== undefined && strum([tuningMidi[s] + col])}
                  style={{ cursor: "pointer" }}
                >
                  <title>{dotLabel}. Tap to hear it.</title>
                  <circle
                    cx={cx(col)} cy={cy(s)} r={DR}
                    fill={isRoot ? ROOT_FILL : ALL_FILL}
                    stroke={isRoot ? ROOT_STROKE : ALL_STROKE}
                    strokeWidth={isRoot ? 2.5 : 1.5}
                  />
                  <text
                    x={cx(col)} y={cy(s)}
                    textAnchor="middle" dominantBaseline="central"
                    fill={isRoot ? ROOT_TEXT : "var(--ds-color-text-on-primary)"}
                    fontSize={note.length > 1 ? 8 : 9}
                    fontWeight="bold"
                    fontFamily="system-ui, -apple-system, sans-serif"
                  >
                    {note}
                  </text>
                </g>
              );
            })
          )}

          {/* String name labels (left) */}
          {tuning.map((note, s) => (
            <text
              key={s}
              x={LW / 2} y={cy(s)}
              textAnchor="middle" dominantBaseline="central"
              fill="var(--ds-color-primary-text)" fontSize={12} fontWeight={600}
              fontFamily="var(--ds-font-sans)"
            >
              {note}
            </text>
          ))}

          {/* Fret number labels (top) */}
          <text
            x={cx(0)} y={HH / 2}
            textAnchor="middle" dominantBaseline="central"
            fill={FRET_LABEL} fontSize={9}
            fontFamily="var(--ds-font-sans)"
          >
            Open
          </text>
          {Array.from({ length: numFrets }, (_, i) => i + 1).map(fret => (
            <text
              key={fret}
              x={cx(fret)} y={HH / 2}
              textAnchor="middle" dominantBaseline="central"
              fill={FRET_LABEL}
              fontSize={11}
              fontFamily="var(--ds-font-sans)"
            >
              {fret}
            </text>
          ))}
        </svg>
      </div>

      {/* Scale info */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Notes & degrees */}
        <Bento className="flex-1">
          <div className="mb-3 text-10 font-semibold uppercase tracking-wider text-ink-muted">
            {rootKey} {scaleType}
          </div>
          <div className="flex flex-wrap gap-2">
            {scaleNoteList.map(({ note, degree }, i) => {
              const isRoot = note === rootKey;
              return (
                <div
                  key={i}
                  className="flex flex-col items-center rounded-lg px-3 py-2"
                  title={
                    isRoot
                      ? `${note} — the root note (degree ${degree}), the 'home base' of this scale`
                      : `${note} — scale degree ${degree}`
                  }
                  style={{
                    background: isRoot ? ROOT_FILL : ALL_FILL,
                    minWidth: 44,
                  }}
                >
                  <span
                    className="text-13 font-semibold leading-tight"
                    style={{ color: isRoot ? ROOT_TEXT : "var(--ds-color-text-on-primary)" }}
                  >
                    {note}
                  </span>
                  {/* The degree is the same label at lower emphasis, so it is
                      the same colour held back rather than a second one. */}
                  <span
                    className="text-10 leading-tight"
                    style={{ color: isRoot ? ROOT_TEXT : "var(--ds-color-text-on-primary)" }}
                  >
                    {degree}
                  </span>
                </div>
              );
            })}
          </div>
        </Bento>

        {/* Legend */}
        <Bento className="flex shrink-0 flex-col justify-center gap-2">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div
                className="w-5 h-5 rounded-full shrink-0"
                style={{ background: ROOT_FILL, border: `2.5px solid ${ROOT_STROKE}` }}
              />
              <span className="text-13 text-ink-primary">Root note ({rootKey})</span>
            </div>
          </div>
        </Bento>
      </div>
    </div>
  );
}
