"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import ChordDiagram from "@/app/components/ChordDiagram";
import { Input, InputSlot } from "@/app/components/ui/input";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { Button } from "@/app/components/ui/button";
import { flatNotes, flatToSharp, sharpNotes } from "@/app/lib/chordShapes";
import { parseChartChord } from "@/app/lib/chordChart";
import { CHORD_TYPE_TOOLTIPS, NECK_FRETS, formatChordLabel, getNeckVoicings, TYPE_GROUPS, type ChordType } from "@/app/lib/chordVoicings";
import { useGuitarSettings } from "@/app/lib/guitarSettings";
import { shapeMidi, strum } from "@/app/lib/strum";

/** C first, the way a chord chart reads, rather than A first as the note tables are. */
const fromC = (notes: string[]) => [...notes.slice(3), ...notes.slice(0, 3)];

/**
 * Every common way to play a chord on the guitar, lowest on the neck first:
 * the open shape where there is one, then the barre shapes up the neck. Pick
 * a root and one or more types, or type the chord ("Cmaj7"). Tap a diagram
 * to hear it.
 */
export default function ChordChart() {
  const settings = useGuitarSettings();
  // Mounted once the saved settings are in, so it starts on the key you play in.
  return settings.ready ? <Chart settings={settings} /> : null;
}

function Chart({ settings }: { settings: ReturnType<typeof useGuitarSettings> }) {
  const { tuning, useFlats } = settings;
  const notes = fromC(useFlats ? flatNotes : sharpNotes);
  const [root, setRoot] = useState<string>(settings.rootNote);
  const [types, setTypes] = useState<ChordType[]>([settings.chordType]);
  const [query, setQuery] = useState("");
  // Only shapes whose highest fretted note is at or below this fret.
  const [maxFret, setMaxFret] = useState(NECK_FRETS);
  const [fretDraft, setFretDraft] = useState(String(NECK_FRETS));

  const same = (a: string, b: string) => (flatToSharp[a] ?? a) === (flatToSharp[b] ?? b);
  const shownRoot = notes.find((n) => same(n, root)) ?? root;
  // Every picked type, in the order the buttons list them.
  const shown = TYPE_GROUPS.flatMap((g) => g.types).filter((t) => types.includes(t));
  const toggle = (t: ChordType) =>
    setTypes((prev) => (prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]));
  const typed = query.trim() ? parseChartChord(query) : null;

  // Every picked type's shapes in one list, so the grid fills the screen.
  const all = shown.flatMap((type) => {
    const label = formatChordLabel(shownRoot, type);
    return getNeckVoicings(shownRoot, type, tuning).map((v) => ({ v, type, label }));
  });
  const fitting = all.filter(({ v }) => Math.max(0, ...v.shape.frets) <= maxFret);
  const missing = shown.filter((t) => !fitting.some((x) => x.type === t));

  const changeFrets = (value: string) => {
    setFretDraft(value);
    const n = Number(value);
    if (Number.isInteger(n) && n >= 1) setMaxFret(Math.min(n, NECK_FRETS));
  };

  const search = (value: string) => {
    setQuery(value);
    const chord = parseChartChord(value);
    if (!chord) return;
    setRoot(chord.note);
    setTypes([chord.type]);
  };

  return (
    <div className='flex flex-col gap-4 p-4' data-testid='chord-chart'>
      <Input
        size='3'
        value={query}
        onChange={(e) => search(e.target.value)}
        placeholder='Type a chord: Cmaj7, F#m7, Bbsus4…'
        aria-label='Look up a chord'
        data-testid='chord-chart-search'
      >
        <InputSlot>
          <Search className='h-4 w-4' />
        </InputSlot>
        {query && (
          <InputSlot>
            <Button data-track='chord-chart.clear-search' variant='ghost' size='icon' aria-label='Clear' onClick={() => setQuery("")}>
              <X className='h-4 w-4' />
            </Button>
          </InputSlot>
        )}
      </Input>
      {query.trim() && !typed && <p className='-mt-2 text-12 text-ink-muted'>Not a chord the chart knows yet.</p>}

      <div className='grid grid-cols-6 gap-1.5 sm:grid-cols-12' role='group' aria-label='Root'>
        {notes.map((n) => (
          <ToggleButton data-track='chord-chart.root' key={n} size='sm' pressed={same(n, shownRoot)} onClick={() => setRoot(n)}>
            {n}
          </ToggleButton>
        ))}
      </div>

      <div className='flex flex-col gap-2'>
        {TYPE_GROUPS.map((g) => (
          <div key={g.label} className='flex flex-wrap items-center gap-1.5' role='group' aria-label={g.label}>
            {g.types.map((t) => (
              <ToggleButton
                data-track='chord-chart.type'
                key={t}
                size='sm'
                pressed={types.includes(t)}
                title={CHORD_TYPE_TOOLTIPS[t]}
                onClick={() => toggle(t)}
              >
                {t}
              </ToggleButton>
            ))}
          </div>
        ))}
      </div>

      <div className='flex flex-wrap items-end justify-between gap-3 border-t border-line-subtle pt-3'>
        <h3 className='text-18 font-semibold text-ink-primary' data-testid='chord-chart-name'>
          {shown.map((t) => formatChordLabel(shownRoot, t)).join(", ")}
        </h3>
        <label className='flex items-center gap-2 text-12 text-ink-muted'>
          Up to fret
          <Input
            type='number'
            min={1}
            max={NECK_FRETS}
            inputMode='numeric'
            value={fretDraft}
            onChange={(e) => changeFrets(e.target.value)}
            onBlur={() => setFretDraft(String(maxFret))}
            className='w-16'
            aria-label='Highest fret to show'
            data-testid='chord-chart-max-fret'
          />
        </label>
      </div>
      <p className='-mt-2 text-12 text-ink-muted'>
        {fitting.length} {fitting.length === 1 ? "shape" : "shapes"} within fret {maxFret}
        {missing.length > 0 && `. None for ${missing.map((t) => formatChordLabel(shownRoot, t)).join(", ")} this low.`}
      </p>

      <ul className='grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-2 gap-y-4' aria-label='Voicings'>
        {fitting.map(({ v, type, label }) => (
          <li
            key={`${type}:${v.shape.frets.join(",")}`}
            className='flex min-w-0 flex-col items-center gap-1 [container-type:inline-size]'
            data-testid='chord-chart-voicing'
          >
            <ChordDiagram
              fit
              shape={v.shape}
              label={label}
              useFlats={useFlats}
              tuning={tuning}
              onPlay={() => strum(shapeMidi(v.shape.frets, tuning.midi))}
            />
            <span className='text-center text-12 text-ink-muted'>
              {v.label}
              {v.position && v.position !== "Open" ? ` · ${v.position}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
