"use client";

import { useState, useMemo } from "react";
import { Button } from "@/app/components/ui/button";
import { Badge, Card, Text } from "@radix-ui/themes";
import { Bento } from "@/app/components/ui/bento";
import { allNotes, getNoteAt, generateChordsAndScales, defaultTuning } from "../lib/music";
import { strum } from "@/app/lib/strum";
import { STANDARD_TUNING } from "@/app/lib/tunings";

// The neck is drawn the way the Scales tool draws it (ScaleTool.tsx): the same
// sizes and the same tokens, so the two read as one instrument.
const BOARD_BG = "var(--ds-color-surface-sunken)";
const BOARD_FACE = "var(--ds-color-surface-base)";
const NUT = "var(--ds-color-text-primary)";
const FRET_WIRE = "var(--ds-color-border-strong)";
const INLAY = "var(--ds-color-border-subtle)";
const DOT_FILL = "var(--ds-color-primary-solid)";
const DOT_TEXT = "var(--ds-color-text-on-primary)";
const ROOT_FILL = "var(--ds-color-accent-solid)";
const MUTED_FILL = "var(--ds-color-surface-raised)";
const MUTED_TEXT = "var(--ds-color-text-muted)";
const FRET_MARKER_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const DOUBLE_MARKER_FRETS = new Set([12, 24]);
const STRING_THICKNESS = [1.8, 1.5, 1.2, 0.9, 0.75, 0.6]; // low E to high e
const FW = 52; // column width per fret
const SH = 36; // row height per string
const LW = 44; // left label width
const HH = 30; // header height (fret numbers)
const PR = 16; // right padding
const PB = 12; // bottom padding
const DR = 12; // dot radius
/** The smallest label on the neck (note dots, "Open"), in viewBox units... */
const LABEL = 10;
/** ...and the neck never draws narrower than this multiple of its natural width, so no label lands under 11px on screen. */
const MIN_SCALE = 11 / LABEL;

interface ChordMatch {
  name: string;
  notes: string[];
  matchType: "exact" | "subset" | "superset";
  /** Number of chord notes not present in the selection (0 = exact) */
  missingCount: number;
  /** Number of selected notes not in the chord (0 = exact or subset) */
  extraCount: number;
}

function identifyChords(selectedNotes: string[]): ChordMatch[] {
  const { chords } = generateChordsAndScales();
  const selectedSet = new Set(selectedNotes.map((n) => n.toUpperCase()));

  if (selectedSet.size === 0) return [];

  const results: ChordMatch[] = [];

  for (const [name, notes] of Object.entries(chords)) {
    const chordSet = new Set(notes.map((n) => n.toUpperCase()));

    const intersection = [...selectedSet].filter((n) => chordSet.has(n));
    const missingCount = chordSet.size - intersection.length; // in chord but not selected
    const extraCount = selectedSet.size - intersection.length; // selected but not in chord

    // Only include if at least all selected notes are in the chord (selectedSet ⊆ chordSet)
    // OR chord is contained in selection
    if (extraCount === 0) {
      // All selected notes are in this chord
      const matchType = missingCount === 0 ? "exact" : "subset";
      results.push({ name, notes, matchType, missingCount, extraCount });
    } else if (missingCount === 0 && extraCount > 0) {
      // Chord is fully contained in selection (user has extra notes)
      results.push({ name, notes, matchType: "superset", missingCount, extraCount });
    }
  }

  // Sort: exact first, then by missing notes, then by extra, then alphabetically
  results.sort((a, b) => {
    if (a.missingCount !== b.missingCount) return a.missingCount - b.missingCount;
    if (a.extraCount !== b.extraCount) return a.extraCount - b.extraCount;
    return a.name.localeCompare(b.name);
  });

  return results;
}

/**
 * `rootNote` is the page's Root Note. The finder still works bottom-up — you
 * pick notes and it names them — so the root only marks where it sits on the
 * neck rather than choosing anything for you.
 */
export default function ChordFinder({
  rootNote,
  tuning = defaultTuning,
  tuningMidi = STANDARD_TUNING.midi,
}: { rootNote?: string; tuning?: string[]; /** The open strings' pitches, so a tapped note can sound. */ tuningMidi?: number[] } = {}) {
  const totalFrets = 12;

  // Set of "stringIndex-fret" keys that are currently selected
  const [selectedPositions, setSelectedPositions] = useState<Set<string>>(new Set());

  // When non-null, the fretboard previews all positions for this chord
  const [pinnedChord, setPinnedChord] = useState<ChordMatch | null>(null);

  const handleNoteClick = (stringIndex: number, fret: number) => {
    const key = `${stringIndex}-${fret}`;
    // Hear the note as it goes on; taking one off is silent.
    if (!selectedPositions.has(key) && tuningMidi[stringIndex] !== undefined) strum([tuningMidi[stringIndex] + fret]);
    setSelectedPositions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const handleClear = () => {
    setSelectedPositions(new Set());
    setPinnedChord(null);
  };

  const handleChordPin = (m: ChordMatch) => {
    setPinnedChord((prev) => (prev?.name === m.name ? null : m));
  };

  // Derive unique pitch-class notes from selected positions
  const selectedNotes = useMemo(() => {
    const noteSet = new Set<string>();
    for (const pos of selectedPositions) {
      const [si, fret] = pos.split("-").map(Number);
      const note = getNoteAt(tuning[si], fret).toUpperCase();
      noteSet.add(note);
    }
    return [...noteSet].sort((a, b) => allNotes.indexOf(a) - allNotes.indexOf(b));
  }, [selectedPositions, tuning]);

  const chordMatches = useMemo(() => identifyChords(selectedNotes), [selectedNotes]);

  const exactMatches = chordMatches.filter((m) => m.matchType === "exact");
  const partialMatches = chordMatches.filter((m) => m.matchType !== "exact").slice(0, 20);

  // Notes to highlight when a chord is pinned
  const pinnedNoteSet = useMemo(() => new Set((pinnedChord?.notes ?? []).map((n) => n.toUpperCase())), [pinnedChord]);

  const matchTypeLabel = (m: ChordMatch) => {
    if (m.matchType === "exact") return "Exact";
    if (m.matchType === "subset") return `Missing ${m.missingCount}`;
    return `+${m.extraCount} extra`;
  };

  const rootUpper = rootNote ? rootNote.toUpperCase() : null;

  const rows = tuning.length;
  const W = LW + (totalFrets + 1) * FW + PR;
  const H = HH + rows * SH + PB;
  /** Centre of a column: 0 is the open string. */
  const cx = (col: number) => LW + col * FW + FW / 2;
  /** Centre of a string's row, the highest string on top. */
  const cy = (s: number) => HH + (rows - 1 - s) * SH + SH / 2;

  const matchTypeBadgeColor = (m: ChordMatch) =>
    m.matchType === "exact" ? "green" : m.matchType === "subset" ? "gray" : "amber";

  /** A match to pin: a Radix Card that is also the button. */
  const matchCard = (m: ChordMatch, big: boolean) => (
    <Card
      key={m.name}
      asChild
      className={`min-w-[120px] ${pinnedChord?.name === m.name ? "bg-[var(--accent-a3)] shadow-[inset_0_0_0_1px_var(--accent-9)]" : ""}`}
    >
      <button data-track='chord-finder.chord-pin' onClick={() => handleChordPin(m)} aria-pressed={pinnedChord?.name === m.name} className='flex flex-col items-start gap-1 text-left'>
        <Text size={big ? "5" : "3"} weight={big ? "bold" : "medium"}>
          {m.name}
        </Text>
        <Text size='1' color='gray'>
          {m.notes.join(" – ")}
        </Text>
        <Badge size='1' radius='full' variant='soft' color={matchTypeBadgeColor(m)}>
          {matchTypeLabel(m)}
        </Badge>
      </button>
    </Card>
  );

  return (
    <div className='flex flex-1 flex-col gap-6'>
      {/* Pinned chord banner */}
      {pinnedChord && (
        <Bento className='flex items-center justify-between gap-3'>
          <div>
            <span className='text-10 font-semibold text-ink-muted uppercase tracking-wider'>Previewing</span>
            <div className='flex items-baseline gap-2 mt-1'>
              <span className='text-20 font-semibold text-ink-primary'>{pinnedChord.name}</span>
              <span className='text-13 text-ink-muted'>{pinnedChord.notes.join(" – ")}</span>
            </div>
          </div>
          <Button data-track='chord-finder.back-to-selection' variant='ghost' size='sm' onClick={() => setPinnedChord(null)} className='rounded-full'>
            Back to selection
          </Button>
        </Bento>
      )}

      {/* Clear button + selected note pills */}
      <div className='flex flex-wrap items-center gap-3'>
        <Button data-track='chord-finder.clear' variant='primary' size='lg' onClick={handleClear} disabled={selectedPositions.size === 0}>
          Clear
        </Button>
        {selectedNotes.length === 0 ? (
          <span className='text-13 italic text-ink-muted'>No notes selected yet</span>
        ) : (
          <div className='flex flex-wrap gap-2'>
            {selectedNotes.map((note) => (
              <span
                key={note}
                className='rounded-full bg-primary-solid px-3 py-1 text-13 font-medium text-ink-on-primary'
              >
                {note}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Fretboard: the same neck the Scales tool draws */}
      <div className='overflow-x-auto rounded-lg' style={{ background: BOARD_BG }}>
        <svg width='100%' viewBox={`0 0 ${W} ${H}`} style={{ display: "block", minWidth: Math.ceil(W * MIN_SCALE) }} data-testid='chord-neck'>
          <rect width={W} height={H} fill={BOARD_BG} />
          <rect x={LW} y={HH} width={(totalFrets + 1) * FW + PR} height={rows * SH} fill={BOARD_FACE} />
          <rect x={LW} y={HH} width={FW} height={rows * SH} fill={BOARD_BG} />

          {/* Nut */}
          <line x1={LW + FW} y1={HH + 4} x2={LW + FW} y2={HH + rows * SH - 4} stroke={NUT} strokeWidth={5} strokeLinecap='round' />

          {/* Fret wires */}
          {Array.from({ length: totalFrets }, (_, i) => i + 1).map((fret) => (
            <line
              key={fret}
              x1={LW + (fret + 1) * FW}
              y1={HH + 4}
              x2={LW + (fret + 1) * FW}
              y2={HH + rows * SH - 4}
              stroke={FRET_WIRE}
              strokeWidth={1.5}
              strokeLinecap='round'
            />
          ))}

          {/* Position markers */}
          {FRET_MARKER_FRETS.filter((f) => f <= totalFrets).map((fret) =>
            DOUBLE_MARKER_FRETS.has(fret) ? (
              <g key={fret}>
                <circle cx={cx(fret)} cy={(cy(1) + cy(2)) / 2} r={4.5} fill={INLAY} />
                <circle cx={cx(fret)} cy={(cy(3) + cy(4)) / 2} r={4.5} fill={INLAY} />
              </g>
            ) : (
              <circle key={fret} cx={cx(fret)} cy={(cy(2) + cy(3)) / 2} r={4.5} fill={INLAY} />
            )
          )}

          {/* Strings */}
          {tuning.map((_, s) => (
            <line key={s} x1={LW} y1={cy(s)} x2={W - PR} y2={cy(s)} stroke={FRET_WIRE} strokeWidth={STRING_THICKNESS[s] ?? 1} />
          ))}

          {/* Every place a finger can go. Picked notes are dots; the rest are
              a name on the string until they are pointed at. */}
          {tuning.map((baseNote, stringIndex) =>
            Array.from({ length: totalFrets + 1 }, (_, fret) => {
              const note = getNoteAt(baseNote, fret).toUpperCase();
              const isSelected = selectedPositions.has(`${stringIndex}-${fret}`);
              const isHighlighted = pinnedChord ? pinnedNoteSet.has(note) : isSelected;
              const isRoot = rootUpper !== null && note === rootUpper;
              const where = `${note} — string ${stringIndex + 1}, fret ${fret}`;
              return (
                <g
                  data-track='chord-finder.fret-note'
                  key={`${stringIndex}-${fret}`}
                  className='group select-none'
                  data-note={note}
                  data-on={isHighlighted ? "" : undefined}
                  opacity={pinnedChord && !isHighlighted ? 0.45 : 1}
                  onClick={() => (pinnedChord ? undefined : handleNoteClick(stringIndex, fret))}
                  style={{ cursor: pinnedChord ? "default" : "pointer" }}
                >
                  <title>{isRoot ? `${where} (your root note)` : where}</title>
                  <circle
                    cx={cx(fret)}
                    cy={cy(stringIndex)}
                    r={DR}
                    className={isHighlighted || pinnedChord ? undefined : "opacity-0 group-hover:opacity-100"}
                    fill={isHighlighted ? (isRoot ? ROOT_FILL : DOT_FILL) : MUTED_FILL}
                    stroke={isHighlighted && isRoot ? NUT : FRET_WIRE}
                    strokeWidth={isRoot ? 2.5 : 1.5}
                    opacity={isHighlighted || !pinnedChord ? undefined : 0}
                  />
                  <text
                    x={cx(fret)}
                    y={cy(stringIndex)}
                    textAnchor='middle'
                    dominantBaseline='central'
                    fill={isHighlighted ? DOT_TEXT : MUTED_TEXT}
                    stroke={isHighlighted ? undefined : fret === 0 ? BOARD_BG : BOARD_FACE}
                    strokeWidth={isHighlighted ? undefined : 4}
                    paintOrder='stroke'
                    fontSize={LABEL}
                    fontWeight='bold'
                    fontFamily='system-ui, -apple-system, sans-serif'
                  >
                    {note}
                  </text>
                </g>
              );
            })
          )}

          {/* String names */}
          {tuning.map((note, s) => (
            <text
              key={s}
              x={LW / 2}
              y={cy(s)}
              textAnchor='middle'
              dominantBaseline='central'
              fill='var(--ds-color-primary-text)'
              fontSize={12}
              fontWeight={600}
              fontFamily='var(--ds-font-sans)'
            >
              {note}
            </text>
          ))}

          {/* Fret numbers */}
          <text x={cx(0)} y={HH / 2} textAnchor='middle' dominantBaseline='central' fill={MUTED_TEXT} fontSize={LABEL} fontFamily='var(--ds-font-sans)'>
            Open
          </text>
          {Array.from({ length: totalFrets }, (_, i) => i + 1).map((fret) => (
            <text
              key={fret}
              x={cx(fret)}
              y={HH / 2}
              textAnchor='middle'
              dominantBaseline='central'
              fill={MUTED_TEXT}
              fontSize={11}
              fontFamily='var(--ds-font-sans)'
            >
              {fret}
            </text>
          ))}
        </svg>
      </div>

      {/* Chord Results */}
      <div className='flex flex-1 flex-col gap-4'>
        {selectedNotes.length === 0 && (
          <div className='flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-subtle p-8 text-center text-ink-muted'>
            Select notes on the fretboard above to identify chords
          </div>
        )}

        {selectedNotes.length > 0 && exactMatches.length === 0 && partialMatches.length === 0 && (
          <div className='rounded-lg border border-dashed border-line-strong p-6 text-center text-ink-muted'>
            No matching chords found — try selecting different notes
          </div>
        )}

        {exactMatches.length > 0 && (
          <div>
            <h3 className='mb-3 text-12 font-semibold uppercase tracking-wider text-ink-muted'>Exact Matches</h3>
            <div className='flex flex-wrap gap-3'>
              {exactMatches.map((m) => matchCard(m, true))}
            </div>
          </div>
        )}

        {partialMatches.length > 0 && (
          <div>
            <h3 className='mb-3 text-12 font-semibold uppercase tracking-wider text-ink-muted'>Possible Chords</h3>
            <div className='flex flex-wrap gap-3'>
              {partialMatches.map((m) => matchCard(m, false))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
