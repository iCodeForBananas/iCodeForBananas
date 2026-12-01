"use client";

import { useState, useMemo } from "react";
import "../components/fretboard.css";
import { allNotes, getNoteAt, generateChordsAndScales } from "../lib/music";
import { useGuitarSettings } from "../lib/guitarSettings";
import { TuningRow } from "../guitar/GuitarSettingsPanel";
import BentoBoard, { type BentoPanel } from "../components/BentoBoard";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import { ToggleButton } from "@/app/components/ui/toggle-button";

const SCALE_TYPES = [
  "Major",
  "Minor",
  "Pentatonic Major",
  "Pentatonic Minor",
  "Blues",
  "Phrygian",
  "Phrygian Dominant",
  "Harmonic Minor",
  "Melodic Minor",
];

const SCALE_TOOLTIPS: Record<string, string> = {
  "Major": "Bright and happy — the scale most melodies are built from",
  "Minor": "Darker and more serious — the natural minor scale",
  "Pentatonic Major": "Five notes, no sour ones — the easiest scale to solo with",
  "Pentatonic Minor": "Five notes with a bluesy edge — the rock and blues workhorse",
  "Blues": "The minor pentatonic plus the flat 5 'blue note'",
  "Phrygian": "A minor scale with a flat 2nd — Spanish and metal flavoured",
  "Phrygian Dominant": "Phrygian with a major 3rd — the exotic, Middle-Eastern sound",
  "Harmonic Minor": "Minor with a raised 7th — dramatic, classical tension",
  "Melodic Minor": "Minor with a raised 6th and 7th — smooth jazz-minor colour",
};

// Uniform, touch-friendly control button (≥44px tap target for iPad use)
/** 44px, so a note is easy to hit on a phone. */
const TOUCH_BUTTON = "min-h-[44px] min-w-[44px]";

const TOTAL_FRETS = 12;

export default function FretboardQuizPage() {
  const [selectedKey, setSelectedKey] = useState("G");
  const [selectedScaleType, setSelectedScaleType] = useState("Major");
  const [guessedNotes, setGuessedNotes] = useState<Set<string>>(new Set());
  const [incorrectGuesses, setIncorrectGuesses] = useState<Set<string>>(new Set());
  const [incorrectCount, setIncorrectCount] = useState(0);

  const tuning = useGuitarSettings().tuning.notes;

  const { scales } = useMemo(() => generateChordsAndScales(), []);

  const scaleKey = `${selectedKey} ${selectedScaleType}`;
  const scaleNotes = useMemo(
    () => (scales[scaleKey] || []).map((n) => n.toUpperCase()),
    [scales, scaleKey]
  );

  // Every fretboard position that belongs to the scale — the full set to find.
  const scalePositions = useMemo(() => {
    const positions = new Set<string>();
    for (let fret = 0; fret <= TOTAL_FRETS; fret++) {
      tuning.forEach((baseNote, stringIndex) => {
        const note = getNoteAt(baseNote, fret).toUpperCase();
        if (scaleNotes.includes(note)) positions.add(`${stringIndex}-${fret}`);
      });
    }
    return positions;
  }, [scaleNotes, tuning]);

  const totalNotesToFind = scalePositions.size;
  const foundCount = guessedNotes.size;
  const isComplete = totalNotesToFind > 0 && foundCount === totalNotesToFind;
  const totalAttempts = foundCount + incorrectCount;
  const scorePercent = totalAttempts > 0 ? Math.round((foundCount / totalAttempts) * 100) : 0;
  const foundPercent = totalNotesToFind > 0 ? Math.round((foundCount / totalNotesToFind) * 100) : 0;

  const resetRound = () => {
    setGuessedNotes(new Set());
    setIncorrectGuesses(new Set());
    setIncorrectCount(0);
  };

  const handleNoteClick = (stringIndex: number, fret: number) => {
    const positionKey = `${stringIndex}-${fret}`;
    if (guessedNotes.has(positionKey)) return;

    const note = getNoteAt(tuning[stringIndex], fret).toUpperCase();

    if (scaleNotes.includes(note)) {
      setGuessedNotes((prev) => new Set(prev).add(positionKey));
      return;
    }

    setIncorrectCount((prev) => prev + 1);
    setIncorrectGuesses((prev) => new Set(prev).add(positionKey));
    // The red flash is feedback, not state worth keeping.
    setTimeout(() => {
      setIncorrectGuesses((prev) => {
        const updated = new Set(prev);
        updated.delete(positionKey);
        return updated;
      });
    }, 500);
  };

  const handleKeyChange = (newKey: string) => {
    setSelectedKey(newKey);
    resetRound();
  };

  const handleScaleTypeChange = (newType: string) => {
    setSelectedScaleType(newType);
    resetRound();
  };

  // ── Panel contents ──────────────────────────────────────────────────────────

  const fretboardContent = (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        Find every{" "}
        <span className="font-semibold text-ink-primary">
          {selectedKey} {selectedScaleType}
        </span>{" "}
        note. Click a fret to guess whether that note is in the scale.
      </p>

      <div className="fretboard-wrapper overflow-auto">
        <div className="flex mb-1" style={{ minWidth: 800 }}>
          {[...Array(TOTAL_FRETS + 1).keys()].map((fret) => (
            <div
              key={fret}
              className="fret-number text-center flex-1 text-xs text-ink-muted"
            >
              {fret}
            </div>
          ))}
        </div>

        <div className="fretboard flex" style={{ minWidth: 800 }}>
          {[...Array(TOTAL_FRETS + 1).keys()].map((fret) => (
            <div key={fret} className="fret flex flex-col flex-1 gap-1">
              {tuning
                .slice()
                .reverse()
                .map((baseNote, reversedIndex) => {
                  const stringIndex = tuning.length - 1 - reversedIndex;
                  const note = getNoteAt(baseNote, fret).toUpperCase();
                  const positionKey = `${stringIndex}-${fret}`;
                  const isGuessed = guessedNotes.has(positionKey);
                  const isIncorrect = incorrectGuesses.has(positionKey);

                  const stateClass = isGuessed ? "correct" : isIncorrect ? "wrong" : "";

                  return (
                    <div
                      key={reversedIndex}
                      onClick={() => handleNoteClick(stringIndex, fret)}
                      className={`note cursor-pointer select-none transition-colors hover:bg-primary-solid hover:text-ink-on-primary ${
                        fret === 0 ? "open" : ""
                      } ${stateClass}`}
                      title={
                        isGuessed
                          ? `${note} — string ${stringIndex + 1}, fret ${fret} (found)`
                          : `String ${stringIndex + 1}, fret ${fret} — click to guess`
                      }
                    >
                      {isGuessed ? note : "?"}
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const scoreContent = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <Bento size="1" className="flex flex-1 min-w-[110px] flex-col gap-1">
          <span
            className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
            title="How many of the scale's fretboard positions you have found so far"
          >
            Found
          </span>
          <span className="text-2xl font-bold tabular-nums text-ink-primary">
            {foundCount}
            <span className="text-base font-medium text-ink-muted">
              /{totalNotesToFind}
            </span>
          </span>
        </Bento>

        <Bento size="1" className="flex flex-1 min-w-[110px] flex-col gap-1">
          <span
            className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
            title="Correct guesses as a share of every guess you have made this round"
          >
            Accuracy
          </span>
          <span className="text-2xl font-bold tabular-nums text-ink-primary">
            {totalAttempts > 0 ? `${scorePercent}%` : "—"}
          </span>
        </Bento>

        <Bento size="1" className="flex flex-1 min-w-[110px] flex-col gap-1">
          <span
            className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
            title="Guesses on notes that are not in this scale"
          >
            Misses
          </span>
          <span className="text-2xl font-bold tabular-nums text-ink-primary">
            {incorrectCount}
          </span>
        </Bento>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-surface-sunken/70"
        title={`${foundPercent}% of this scale found`}
      >
        <div
          className="h-full rounded-full bg-primary-solid transition-all"
          style={{ width: `${foundPercent}%`, background: "var(--ds-color-primary-solid)" }}
        />
      </div>

      {isComplete && (
        <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-13 font-medium text-success">
          🎉 Every {selectedKey} {selectedScaleType} note found — {scorePercent}% accuracy.
        </div>
      )}
    </div>
  );

  const legendContent = (
    <div className="flex flex-col gap-3">
      {[
        { swatch: "bg-success/30", label: "Correct — the note is in the scale", border: "border border-success/40" },
        { swatch: "bg-danger/30", label: "Wrong — that note is outside the scale", border: "border border-danger/40" },
        { swatch: "bg-surface-raised", label: "Not guessed yet", border: "border border-line-subtle" },
      ].map((row) => (
        <div key={row.label} className="flex items-center gap-3">
          <div className={`h-5 w-5 shrink-0 rounded-md ${row.swatch} ${row.border}`} />
          <span className="text-sm text-ink-muted">{row.label}</span>
        </div>
      ))}
      <p className="mt-1 text-xs text-ink-muted">
        Every position is its own guess, so the same note has to be found on each string it
        appears on. Changing the key or the scale starts a fresh round.
      </p>
    </div>
  );

  const panels: BentoPanel[] = [
    {
      id: "fretboard",
      title: "Fretboard",
      tooltip:
        "The first twelve frets in your chosen tuning, with every note hidden. Click a position to guess whether it belongs to the selected scale — correct guesses reveal the note.",
      defaultColSpan: 12,
      defaultRowSpan: 3,
      content: fretboardContent,
    },
    {
      id: "score",
      title: "Score",
      tooltip:
        "How far through the scale you are, how accurate your guesses have been, and how many notes you have missed this round.",
      defaultColSpan: 7,
      defaultRowSpan: 2,
      content: scoreContent,
    },
    {
      id: "legend",
      title: "Legend",
      tooltip: "What each colour on the fretboard means.",
      defaultColSpan: 5,
      defaultRowSpan: 2,
      content: legendContent,
    },
  ];

  return (
    <div className="flex flex-1 min-h-0 flex-col p-4 sm:p-6">

      {/* ── Controls — two rows in a bento card, pinned at top ───────────────── */}
      <div
        className="mb-4 flex flex-col gap-4 rounded-lg bg-surface-raised p-4 sm:p-4"
        style={{ border: "1px solid var(--border-color)" }}
      >

        {/* Row 1: Key */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p
            className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0"
            title="The root note of the scale you are being quizzed on"
          >
            Key
          </p>
          <div className="flex flex-wrap gap-2">
            {allNotes.map((note) => (
              <ToggleButton
                key={note}
                size='lg'
                pressed={selectedKey === note}
                onClick={() => handleKeyChange(note)}
                title={`Quiz the ${note} ${selectedScaleType} scale — starts a fresh round`}
                className={TOUCH_BUTTON}
              >
                {note}
              </ToggleButton>
            ))}
          </div>
        </div>

        {/* Row 2: Scale, and a way to start over */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p
            className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0"
            title="Which scale's notes you are hunting for — each has its own pattern and mood"
          >
            Scale
          </p>
          <div className="flex flex-wrap gap-2">
            {SCALE_TYPES.map((type) => (
              <ToggleButton
                key={type}
                size='lg'
                pressed={selectedScaleType === type}
                onClick={() => handleScaleTypeChange(type)}
                title={SCALE_TOOLTIPS[type] ?? type}
                className={TOUCH_BUTTON}
              >
                {type}
              </ToggleButton>
            ))}
          </div>
          <Button
            size='lg'
            variant='secondary'
            onClick={resetRound}
            title="Clear every guess and start this scale again"
            className={`${TOUCH_BUTTON} ml-auto`}
          >
            Restart
          </Button>
        </div>

        {/* Row 3: Tuning, shared with every Guitar tool. A guess is a string
            and fret, so a new tuning starts a fresh round. */}
        <TuningRow onChange={resetRound} />
      </div>

      {/* ── Bento board — drag to rearrange, drag a corner to resize ──────────── */}
      <BentoBoard storageKey="fretboard-quiz-bento-v1" panels={panels} />

    </div>
  );
}
