"use client";

import { useMemo, useState } from "react";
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
import { chordsInKey, keyForProgression, keyLabel, parseSongKey, resolvePinned, togglePin } from "./pinnedProgressions";
import styles from "./songwriter.module.css";

const FILTERS: { id: FeelingFilter; label: string }[] = [
  { id: null, label: "All" },
  { id: "popular", label: "Popular" },
  ...FEELINGS.map((f) => ({ id: f.id, label: f.label })),
];

export interface ProgressionsPanelProps {
  onClose: () => void;
  /** The sheet's key as written, and the preview's transposition, so the chords match the song on screen. */
  songKey: string | null | undefined;
  transposeSteps: number;
  /** Pinned names, in pin order. */
  pinned: string[];
  onPinnedChange: (next: string[]) => void;
}

/**
 * The Progressions panel: every progression in the catalog, spelled out in
 * the song's key, with the ones being tried for this song pinned at the top.
 * Pins ride on the sheet, so they come back wherever the song is opened.
 */
export default function ProgressionsPanel({ onClose, songKey, transposeSteps, pinned, onPinnedChange }: ProgressionsPanelProps) {
  const [query, setQuery] = useState("");
  const [feeling, setFeeling] = useState<FeelingFilter>(null);

  const song = parseSongKey(songKey, transposeSteps);
  const pinnedList = resolvePinned(pinned);
  const list = useMemo(() => filterProgressions(PROGRESSIONS, { feeling, query }), [feeling, query]);
  const toggle = (name: string) => onPinnedChange(togglePin(pinned, name));

  return (
    <>
      <div
        data-track='songwriter.progressions.backdrop-close'
        className={`${styles.backdrop} absolute inset-0 z-30 bg-surface-sunken/40 print:hidden`}
        onClick={onClose}
        aria-hidden='true'
      />
      <aside aria-label='Progressions' className={`${styles.sidePanel} ${styles.drums} print:hidden`} data-testid='progressions-panel'>
        <div>
          <h2 className={styles.panelH}>Progressions</h2>
          <p className={styles.progKeyNote}>
            {song ? `In this song's key, ${keyLabel(song)}` : "This song has no key, so chords are shown in C"}
          </p>
        </div>

        <section className={styles.group} aria-label='Pinned to this song'>
          <h3 className={styles.panelH}>Pinned to this song{pinnedList.length > 0 && ` · ${pinnedList.length}`}</h3>
          {pinnedList.length === 0 ? (
            <p className={styles.progEmpty}>
              Pin progressions from the list below to keep the ones you&apos;re trying right here with the song.
            </p>
          ) : (
            <ul className={styles.progList}>
              {pinnedList.map((p, i) => (
                <ProgressionRow key={p.name} p={p} song={song} pinned number={i + 1} onToggle={() => toggle(p.name)} />
              ))}
            </ul>
          )}
        </section>

        <section className={styles.group} aria-label='All progressions'>
          <h3 className={styles.panelH}>All progressions</h3>
          <Input
            size='3'
            placeholder='Search name, style, numerals…'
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
          <div className={styles.progFilters} role='group' aria-label='Feeling'>
            {FILTERS.map((f) => (
              <ToggleButton
                data-track='songwriter.progressions.feeling'
                key={f.label}
                size='sm'
                pressed={feeling === f.id}
                onClick={() => setFeeling(f.id)}
              >
                {f.label}
              </ToggleButton>
            ))}
          </div>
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
  song: ReturnType<typeof parseSongKey>;
  pinned: boolean;
  /** Set on the pinned list, where the order is the order they were pinned. */
  number?: number;
  onToggle: () => void;
}) {
  const key = keyForProgression(p.pattern, song);
  const chords = chordsInKey(p.pattern, key);
  const otherKey = song && key.mode !== song.mode;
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
