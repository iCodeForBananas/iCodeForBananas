"use client";

import { Select, Switch, Text } from "@radix-ui/themes";
import { flatNotes, flatToSharp, sharpNotes, sharpToFlat } from "@/app/lib/chordShapes";
import { CHORD_TYPE_TOOLTIPS, TYPE_GROUPS, type ChordType } from "@/app/lib/chordVoicings";
import { MAX_POSITION, updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import { TUNINGS } from "@/app/lib/tunings";
import { Bento } from "@/app/components/ui/bento";

/** 1st, 2nd, 3rd, 4th … 11th, 12th. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

const POSITIONS: (number | null)[] = [null, ...Array.from({ length: MAX_POSITION }, (_, i) => i + 1)];

/** A setting's name above its control, in the style the site's card titles use. */
function Field({ label, title, children }: { label: string; title?: string; children: React.ReactNode }) {
  return (
    <label className='flex flex-col gap-1.5' title={title}>
      <Text as='span' size='1' weight='bold' color='gray' className='uppercase tracking-wide'>
        {label}
      </Text>
      {children}
    </label>
  );
}

/**
 * The one set of guitar settings every tool reads, in a card at the top of
 * each tool: key, chord type, tuning and position, each a menu. It used to be
 * a grid of buttons that filled most of a tablet's screen; menus keep the tool
 * itself in view and match the controls the rest of the site uses.
 */
export default function GuitarSettingsPanel() {
  const { rootNote, chordType, useFlats, tuning, position } = useGuitarSettings();
  const notes = useFlats ? flatNotes : sharpNotes;
  const shownRoot = notes.find((n) => (flatToSharp[n] ?? n) === (flatToSharp[rootNote] ?? rootNote)) ?? rootNote;
  const setFlats = (on: boolean) =>
    updateGuitarSettings({
      useFlats: on,
      rootNote: (on ? sharpToFlat[rootNote] : flatToSharp[rootNote]) ?? rootNote,
    });

  return (
    <Bento data-testid='guitar-settings'>
      <div className='flex flex-wrap items-end gap-x-5 gap-y-4'>
        <Field label='Key' title='The root note: what every tool builds on'>
          <Select.Root size='3' value={shownRoot} onValueChange={(v) => updateGuitarSettings({ rootNote: v })}>
            <Select.Trigger aria-label='Root note' className='min-w-20' />
            <Select.Content position='popper'>
              {notes.map((n) => (
                <Select.Item key={n} value={n}>
                  {n}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </Field>

        <Text as='label' size='2' className='flex h-10 items-center gap-2' title='Spell notes with flats (B♭) instead of sharps (A♯)'>
          <Switch size='3' checked={useFlats} onCheckedChange={setFlats} />
          Flats
        </Text>

        <Field label='Chord type' title={CHORD_TYPE_TOOLTIPS[chordType]}>
          <Select.Root size='3' value={chordType} onValueChange={(v) => updateGuitarSettings({ chordType: v as ChordType })}>
            <Select.Trigger aria-label='Chord type setting' className='min-w-28' />
            <Select.Content position='popper'>
              {TYPE_GROUPS.map((g) => (
                <Select.Group key={g.label}>
                  <Select.Label>{g.label}</Select.Label>
                  {g.types.map((t) => (
                    <Select.Item key={t} value={t}>
                      {t}
                    </Select.Item>
                  ))}
                </Select.Group>
              ))}
            </Select.Content>
          </Select.Root>
        </Field>

        <Field label='Tuning' title={tuning.notes.join(" ")}>
          <Select.Root size='3' value={tuning.id} onValueChange={(v) => updateGuitarSettings({ tuningId: v })}>
            <Select.Trigger aria-label='Tuning' className='min-w-32' />
            <Select.Content position='popper'>
              {TUNINGS.map((t) => (
                <Select.Item key={t.id} value={t.id}>
                  {t.name} <span className='text-ink-muted'>· {t.notes.join(" ")}</span>
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </Field>

        <Field label='Position' title='Where the hand sits: position N puts the index finger at fret N'>
          <Select.Root size='3'
            value={position === null ? "open" : String(position)}
            onValueChange={(v) => updateGuitarSettings({ position: v === "open" ? null : Number(v) })}
          >
            <Select.Trigger aria-label='Position setting' className='min-w-24' />
            <Select.Content position='popper'>
              {POSITIONS.map((p) => (
                <Select.Item key={String(p)} value={p === null ? "open" : String(p)}>
                  {p === null ? "Open" : `${ordinal(p)} fret`}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </Field>
      </div>
    </Bento>
  );
}
