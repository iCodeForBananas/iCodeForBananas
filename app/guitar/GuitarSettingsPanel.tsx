"use client";

import { flatNotes, flatToSharp, sharpNotes, sharpToFlat } from "@/app/lib/chordShapes";
import {
  CHORD_TYPE_TOOLTIPS,
  formatChordLabel,
  GROUP_TOOLTIPS,
  TYPE_GROUPS,
} from "@/app/lib/chordVoicings";
import { MAX_POSITION, updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import { TUNINGS } from "@/app/lib/tunings";
import { Bento } from "@/app/components/ui/bento";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { Select } from "@radix-ui/themes";

// Uniform, touch-friendly control button (≥44px tap target for iPad use)
/** A 44px touch target for the note and chord-type pickers; `on` is the picked one. */
function PickButton({ on, ...props }: Omit<React.ComponentProps<typeof ToggleButton>, "pressed"> & { on: boolean }) {
  return <ToggleButton size='xl' {...props} pressed={on} />;
}

/** 1st, 2nd, 3rd, 4th … 11th, 12th. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

const POSITIONS: (number | null)[] = [null, ...Array.from({ length: MAX_POSITION }, (_, i) => i + 1)];

/** The saved tuning's row of the panel. */
function TuningRow() {
  const { tuning } = useGuitarSettings();
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p
        className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0"
        title="What your strings are tuned to — every chord, scale and fretboard in the Guitar tools is drawn for it"
      >
        Tuning
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {TUNINGS.map((t) => (
          <PickButton
            key={t.id}
            on={tuning.id === t.id}
            onClick={() => updateGuitarSettings({ tuningId: t.id })}
            title={t.description}
          >
            {t.name}
          </PickButton>
        ))}
        <span className="ml-1 text-xs text-ink-muted tabular-nums">{tuning.notes.join(" ")}</span>
      </div>
    </div>
  );
}

/**
 * Root note, chord type, tuning and position: the settings every Guitar tool
 * follows. Shown at the top of each tool; there is no separate Settings page.
 */
export default function GuitarSettingsPanel() {
  const { rootNote: selectedNote, chordType: selectedType, useFlats, position } = useGuitarSettings();
  const displayNotes = useFlats ? flatNotes : sharpNotes;

  const handleFlatsToggle = () => {
    const next = !useFlats;
    updateGuitarSettings({
      useFlats: next,
      rootNote: (next ? sharpToFlat[selectedNote] : flatToSharp[selectedNote]) ?? selectedNote,
    });
  };

  return (
  <Bento className="flex flex-col gap-4">
    {/* Row 1: Root note */}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p
        className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0"
        title="The starting note of your chord — this is what gives the chord its name (e.g. choosing C builds a C Major chord)"
      >
        Root Note
      </p>
      <div className="flex flex-wrap gap-2">
        {displayNotes.map((note) => {
          const active =
            selectedNote === note ||
            (flatToSharp[selectedNote] ?? selectedNote) === (flatToSharp[note] ?? note);
          return (
            <PickButton
              key={note}
              on={active}
              onClick={() => updateGuitarSettings({ rootNote: note })}
              title={`Select ${note} as your root note — builds a ${formatChordLabel(note, selectedType)} chord`}
            >
              {note}
            </PickButton>
          );
        })}
        <span className="mx-1 text-ink-muted self-center">|</span>
        <PickButton
          on={useFlats}
          onClick={handleFlatsToggle}
          title="Toggle between sharp (♯) and flat (♭) note names — these are the same pitches written two different ways (e.g. F♯ and G♭ are the exact same note)"
        >
          ♭ Flats
        </PickButton>
      </div>
    </div>

    {/* Row 2: Chord type */}
    <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
      <p
        className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0 pt-1"
        title="The flavor of the chord — different types have very different sounds. Major sounds happy, Minor sounds darker, and the rest add color and complexity"
      >
        Chord Type
      </p>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {TYPE_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="text-xs text-ink-muted mb-2" title={GROUP_TOOLTIPS[group.label]}>
              {group.label}
            </p>
            <div className="flex flex-wrap gap-2">
              {group.types.map((type) => (
                <PickButton
                  key={type}
                  on={selectedType === type}
                  onClick={() => updateGuitarSettings({ chordType: type })}
                  title={CHORD_TYPE_TOOLTIPS[type] ?? type}
                >
                  {type}
                </PickButton>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Row 3: Tuning */}
    <TuningRow />

    {/* Row 4: Position */}
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p
        className="text-xs font-semibold text-ink-muted uppercase tracking-wider shrink-0"
        title="Where your fretting hand sits — 5th position puts your index finger at the 5th fret. Chords are shown in the shape closest to it"
      >
        Position
      </p>
      <div className="flex flex-wrap gap-2">
        {POSITIONS.map((p) => (
          <PickButton
            key={p ?? "open"}
            on={position === p}
            onClick={() => updateGuitarSettings({ position: p })}
            title={p === null ? "Open position — the lowest shape of each chord, open strings wherever they exist" : `${ordinal(p)} position — index finger at fret ${p}`}
          >
            {p === null ? "Open" : ordinal(p)}
          </PickButton>
        ))}
      </div>
    </div>
  </Bento>
  );
}

/**
 * Every setting the full panel has, as one row of menus: what a tablet gets in
 * its place. The full panel's button grid is quick with a mouse but takes most
 * of an iPad screen; this keeps the tool itself in view and every target a
 * fingertip tall.
 */
export function CompactGuitarSettings({ className }: { className?: string }) {
  const { rootNote, chordType, useFlats, tuning, position } = useGuitarSettings();
  const notes = useFlats ? flatNotes : sharpNotes;
  const toggleFlats = () =>
    updateGuitarSettings({
      useFlats: !useFlats,
      rootNote: (!useFlats ? sharpToFlat[rootNote] : flatToSharp[rootNote]) ?? rootNote,
    });
  const field = "flex flex-col gap-1";
  const label = "text-12 font-semibold uppercase tracking-wider text-ink-muted";
  return (
    <div className={`flex flex-wrap items-end gap-3 ${className ?? ""}`} data-testid='compact-settings'>
      <div className={field}>
        <span className={label}>Key</span>
        <div className='flex gap-1'>
          <Select.Root value={notes.find((n) => (flatToSharp[n] ?? n) === (flatToSharp[rootNote] ?? rootNote)) ?? rootNote} onValueChange={(v) => updateGuitarSettings({ rootNote: v })}>
            <Select.Trigger aria-label='Root note' className='h-11 min-w-20 text-16' />
            <Select.Content position='popper'>
              {notes.map((n) => (
                <Select.Item key={n} value={n} className='h-10 text-16'>
                  {n}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
          <ToggleButton size='lg' pressed={useFlats} onClick={toggleFlats} className='h-11' title='Spell notes with flats'>
            ♭
          </ToggleButton>
        </div>
      </div>
      <div className={field}>
        <span className={label}>Chord type</span>
        <Select.Root value={chordType} onValueChange={(v) => updateGuitarSettings({ chordType: v as typeof chordType })}>
          <Select.Trigger aria-label='Chord type setting' className='h-11 min-w-28 text-16' />
          <Select.Content position='popper'>
            {TYPE_GROUPS.map((g) => (
              <Select.Group key={g.label}>
                <Select.Label>{g.label}</Select.Label>
                {g.types.map((t) => (
                  <Select.Item key={t} value={t} className='h-10 text-16'>
                    {t}
                  </Select.Item>
                ))}
              </Select.Group>
            ))}
          </Select.Content>
        </Select.Root>
      </div>
      <div className={field}>
        <span className={label}>Tuning</span>
        <Select.Root value={tuning.id} onValueChange={(v) => updateGuitarSettings({ tuningId: v })}>
          <Select.Trigger aria-label='Tuning' className='h-11 min-w-32 text-16' />
          <Select.Content position='popper'>
            {TUNINGS.map((t) => (
              <Select.Item key={t.id} value={t.id} className='h-10 text-16'>
                {t.name}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </div>
      <div className={field}>
        <span className={label}>Position</span>
        <Select.Root value={position === null ? "open" : String(position)} onValueChange={(v) => updateGuitarSettings({ position: v === "open" ? null : Number(v) })}>
          <Select.Trigger aria-label='Position setting' className='h-11 min-w-24 text-16' />
          <Select.Content position='popper'>
            {POSITIONS.map((p) => (
              <Select.Item key={String(p)} value={p === null ? "open" : String(p)} className='h-10 text-16'>
                {p === null ? "Open" : ordinal(p)}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
      </div>
    </div>
  );
}
