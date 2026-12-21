"use client";

import { useState } from "react";
import { Select } from "@radix-ui/themes";
import { Pin, PinOff, Search, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Input, InputSlot } from "@/app/components/ui/input";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import {
  ENERGY_LABEL,
  FEELINGS,
  PROGRESSIONS,
  feelingById,
  filterProgressions,
  type FeelingFilter,
  type FeelingProgression,
} from "@/app/lib/progressionCatalog";
import {
  KEY_NOTES,
  capoForShapes,
  chordsInKey,
  keyForProgression,
  keyLabel,
  numeralQuery,
  parseSongKey,
  resolvePinned,
  sameNote,
  startsWithNumerals,
  togglePin,
  type ResolvedKey,
} from "./pinnedProgressions";
import { useSongbookPortal } from "./portal";
import styles from "./songwriter.module.css";

/** The dropdown's choices. Radix Select can't hold a null value, so "all" stands in for it. */
const ALL = "all";
const FILTERS: { id: string; label: string }[] = [
  { id: ALL, label: "All feelings" },
  { id: "popular", label: "Most popular" },
  ...FEELINGS.map((f) => ({ id: f.id, label: f.label })),
];

export interface ProgressionsPanelProps {
  onClose: () => void;
  /** The sheet's key as written, and the preview's transposition, so the chords match the song on screen. */
  songKey: string | null | undefined;
  transposeSteps: number;
  /** The song's capo fret, 0 for none: the panel then starts on the shapes you play. */
  capo?: number;
  /** Pinned names, in pin order. */
  pinned: string[];
  onPinnedChange: (next: string[]) => void;
}

/**
 * The Progressions panel: every progression in the catalog, spelled out in
 * the song's key, with the ones being tried for this song pinned at the top.
 * Pins ride on the sheet, so they come back wherever the song is opened.
 */
export default function ProgressionsPanel({ onClose, songKey, transposeSteps, capo = 0, pinned, onPinnedChange }: ProgressionsPanelProps) {
  const portal = useSongbookPortal();
  const [query, setQuery] = useState("");
  const [feeling, setFeeling] = useState<FeelingFilter>(null);

  // Starts on the song's key (C when it has none); a pick here only changes
  // what the panel shows, never the song.
  // With a capo on, it starts on the shapes under your fingers (a song in G
  // with capo 5 is played in D), and says where the capo goes for any other.
  const [picked, setPicked] = useState<ResolvedKey | null>(null);
  const sounding = parseSongKey(songKey, transposeSteps);
  const song = picked ?? parseSongKey(songKey, transposeSteps - capo) ?? { tonic: "C", mode: "major" };
  const capoHere = sounding && capoForShapes(sounding, song);
  const pinnedList = resolvePinned(pinned);
  // Numerals search the pattern from its first chord ("v-" finds what opens on
  // a minor v); anything else searches names, styles and descriptions, and any
  // word for a feeling ("uplifting", "mad") finds that feeling's progressions.
  const numerals = numeralQuery(query);
  const list = numerals
    ? filterProgressions(PROGRESSIONS, { feeling }).filter((p) => startsWithNumerals(p.pattern, numerals))
    : filterProgressions(PROGRESSIONS, { feeling, query });
  const toggle = (name: string) => onPinnedChange(togglePin(pinned, name));

  return (
    <>
      <div
        data-track='songwriter.progressions.backdrop-close'
        className={`${styles.backdrop} absolute inset-0 z-30 bg-surface-sunken/40 print:hidden`}
        onClick={onClose}
        aria-hidden='true'
      />
      <aside data-track-view='songwriter.progressions-panel.progressions' aria-label='Progressions' className={`${styles.sidePanel} ${styles.drums} print:hidden`} data-testid='progressions-panel'>
        <section data-track-view='songwriter.progressions-panel.key' className={styles.group} aria-label='Key'>
          <div className={styles.progKeys} role='group' aria-label='Key note'>
            {KEY_NOTES.map((n) => (
              <ToggleButton
                data-track='songwriter.progressions.key-note'
                key={n}
                size='md'
                pressed={sameNote(n, song.tonic)}
                onClick={() => setPicked({ tonic: n, mode: song.mode })}
              >
                {n}
              </ToggleButton>
            ))}
          </div>
          <div className={styles.progModes} role='group' aria-label='Key mode'>
            {(["major", "minor"] as const).map((m) => (
              <ToggleButton
                data-track='songwriter.progressions.key-mode'
                key={m}
                size='md'
                pressed={song.mode === m}
                onClick={() => setPicked({ tonic: song.tonic, mode: m })}
              >
                {m === "major" ? "Major" : "Minor"}
              </ToggleButton>
            ))}
          </div>
          {sounding && (capo > 0 || capoHere !== 0) && (
            <p className={styles.progCapo} aria-live='polite'>
              To play {keyLabel(song)} shapes in this song ({keyLabel(sounding)}):{" "}
              <strong>{capoHere ? `capo ${capoHere}` : "no capo"}</strong>
              {capoHere === capo ? " (where it is now)" : ""}
            </p>
          )}
        </section>

        {pinnedList.length > 0 && (
          <ul className={styles.progList} aria-label='Pinned to this song'>
            {pinnedList.map((p, i) => (
              <ProgressionRow key={p.name} p={p} song={song} pinned number={i + 1} onToggle={() => toggle(p.name)} />
            ))}
          </ul>
        )}

        <section data-track-view='songwriter.progressions-panel.all-progressions' className={styles.group} aria-label='All progressions'>
          <Input
            size='3'
            placeholder='Search a feeling: uplifting, angry, gospel…'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label='Search progressions'
          >
            <InputSlot>
              <Search className='w-4 h-4' />
            </InputSlot>
            {query && (
              <InputSlot>
                <Button data-track='songwriter.progressions.clear-search' variant='ghost' size='icon-sm' onClick={() => setQuery("")} aria-label='Clear search'>
                  <X className='w-4 h-4' />
                </Button>
              </InputSlot>
            )}
          </Input>
          <Select.Root size='3' value={feeling ?? ALL} onValueChange={(v) => setFeeling(v === ALL ? null : (v as FeelingFilter))}>
            <Select.Trigger data-track='songwriter.progressions.feeling' aria-label='Feeling' className='w-full' />
            <Select.Content data-track-view='songwriter.progressions-panel.feeling-menu' position='popper' container={portal}>
              {FILTERS.map((f) => (
                <Select.Item key={f.id} value={f.id}>
                  {f.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
          {list.length === 0 ? (
            <p className={styles.progEmpty}>Nothing matches that.</p>
          ) : (
            <ul className={styles.progList}>
              {list.map((p) => (
                <ProgressionRow key={p.name} p={p} song={song} pinned={pinned.includes(p.name)} onToggle={() => toggle(p.name)} />
              ))}
            </ul>
          )}
        </section>
      </aside>
    </>
  );
}

function ProgressionRow({
  p,
  song,
  pinned,
  number,
  onToggle,
}: {
  p: FeelingProgression;
  song: ResolvedKey;
  pinned: boolean;
  /** Set on the pinned list, where the order is the order they were pinned. */
  number?: number;
  onToggle: () => void;
}) {
  const key = keyForProgression(p.pattern, song);
  const chords = chordsInKey(p.pattern, key);
  const otherKey = key.mode !== song.mode;
  return (
    <li className={`${styles.progRow} ${pinned ? styles.progRowPinned : ""}`} data-testid='progression-row' data-pinned={pinned || undefined}>
      <div className={styles.progHead}>
        <div className='min-w-0'>
          <div className={styles.progName} title={p.description}>
            {number !== undefined && <span className={styles.progNumber}>{number}</span>}
            {p.name}
          </div>
          <div className={styles.progMeta}>
            {feelingById(p.feeling).label} · {ENERGY_LABEL[p.energy]} energy · {p.style}
          </div>
        </div>
        <Button
          data-track={pinned ? "songwriter.progressions.unpin" : "songwriter.progressions.pin"}
          variant={pinned ? "primary" : "secondary"}
          size='icon-lg'
          onClick={onToggle}
          aria-pressed={pinned}
          aria-label={pinned ? `Unpin ${p.name}` : `Pin ${p.name} to this song`}
          title={pinned ? "Unpin from this song" : "Pin to this song"}
        >
          {pinned && number !== undefined ? <PinOff className='w-5 h-5' /> : <Pin className='w-5 h-5' />}
        </Button>
      </div>
      <div className={styles.progChords} aria-label={`Chords: ${chords.join(", ")}`}>
        {chords.map((c, i) => (
          <span key={i} className={styles.progChord}>
            {c}
          </span>
        ))}
      </div>
      <div className={styles.progMeta}>
        {p.pattern.replace(/–/g, " – ")}
        {otherKey && ` · in ${keyLabel(key)}`}
      </div>
    </li>
  );
}
