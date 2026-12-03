"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus, Play } from "lucide-react";
import { Select } from "@radix-ui/themes";
import {
  keyModeForChordType,
  noteAtDegree,
  progressionChordType,
  parseRomanPattern,
} from "@/app/lib/chordProgressions";
import {
  ENERGY_LABEL,
  ENERGY_LEVELS,
  FEELINGS,
  PROGRESSIONS,
  feelingById,
  feelingCounts,
  filterProgressions,
  groupByFeeling,
  type Energy,
  type FeelingFilter,
} from "@/app/lib/progressionCatalog";
import {
  TYPE_GROUPS,
  formatChordLabel,
  getNeckVoicings,
  getPowerChordVoicings,
  type NeckVoicing,
} from "@/app/lib/chordVoicings";
import { powerChordLabel } from "@/app/lib/powerChords";
import { useGuitarSettings } from "@/app/lib/guitarSettings";
import type { GuitarTuning } from "@/app/lib/tunings";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import ChordDiagram from "@/app/components/ChordDiagram";
import GuitarToolView from "../GuitarToolView";
import { useAuth } from "@/app/hooks/useAuth";
import { insertSheet } from "@/app/songwriter/useLibrary";
import { songFromProgression } from "@/app/songwriter/fromProgression";
import PlayMode from "./PlayMode";
import { shapeMidi, strum } from "@/app/lib/strum";
import { ordinal } from "../GuitarSettingsPanel";

/**
 * How a shape reads in the Position dropdown: open position when it rings open
 * strings down by the nut, otherwise the fret the hand sits at, then the shape.
 */
const positionLabel = (v: NeckVoicing): string => {
  const open = v.startFret <= 3 && v.shape.frets.includes(0);
  const where = open ? "Open position" : `${ordinal(Math.max(v.startFret, 1))} position`;
  const shape = v.label === "Open / Standard" ? "" : ` · ${v.label}`;
  return `${where}${shape}`;
};

/** A power chord reads by its name, where the hand sits and which string the root is on. */
const powerPositionLabel = (note: string, v: NeckVoicing): string => {
  const where = v.startFret === 0 ? "Open position" : `${ordinal(v.startFret)} position`;
  return `${powerChordLabel(note)} power chord · ${where} · ${v.label}`;
};

/** Diminished chords have no shapes of their own here, but stay pickable on the ° chords. */
const typeOptionsFor = (quality: string): string[] => {
  const all: string[] = TYPE_GROUPS.flatMap((g) => [...g.types]);
  return quality === "Diminished" ? ["Diminished", ...all] : all;
};

/** What one chord of the progression has been changed to, by hand. */
interface ChordPick {
  type?: string;
  /** The exact shape picked. */
  voicingId?: string;
  /** Where the hand was, so changing the type keeps the chord near it. */
  fret?: number | null;
}

/**
 * The rung this chord is played on. With no fret asked for that is the bottom of
 * the ladder; with one, it is whichever rung puts the hand nearest that fret.
 */
const anchorIndex = (voicings: NeckVoicing[], targetFret: number | null): number => {
  if (targetFret === null || voicings.length === 0) return 0;
  let best = 0;
  for (let i = 1; i < voicings.length; i++) {
    if (
      Math.abs(voicings[i].startFret - targetFret) <
      Math.abs(voicings[best].startFret - targetFret)
    ) {
      best = i;
    }
  }
  return best;
};

function ProgressionChordCard({
  roman,
  note,
  type,
  typeOptions,
  voicings,
  powerVoicings,
  selected,
  isPower,
  useFlats,
  tuning,
  onTypeChange,
  onPositionChange,
}: {
  roman: string;
  note: string;
  /** The chord type shown: picked on this card, or the Chord Type setting fitted to the key. */
  type: string;
  typeOptions: string[];
  /** This chord's shapes up the neck, lowest-sounding first. */
  voicings: NeckVoicing[];
  /** The root-and-fifth shapes on this chord's root, whatever its type. */
  powerVoicings: NeckVoicing[];
  selected: NeckVoicing | undefined;
  /** The selected shape is one of the power chords. */
  isPower: boolean;
  useFlats: boolean;
  tuning: GuitarTuning;
  onTypeChange: (type: string) => void;
  onPositionChange: (voicing: NeckVoicing) => void;
}) {
  const shape = selected?.shape ?? null;
  const label = isPower ? powerChordLabel(note) : formatChordLabel(note, type);
  const allVoicings = [...voicings, ...powerVoicings];

  return (
    <Bento className="flex flex-col items-center gap-2">
      <span
        className="text-xs font-semibold tracking-wider text-ink-muted"
        title="Scale degree of this chord within the key — case shows major/minor (e.g. vi vs VI), ° shows diminished"
      >
        {roman}
      </span>
      {shape ? (
        <ChordDiagram
          shape={shape}
          label={label}
          useFlats={useFlats}
          tuning={tuning}
          onPlay={() => strum(shapeMidi(shape.frets, tuning.midi))}
        />
      ) : (
        <div className="flex flex-col items-center gap-1 py-4">
          <span className="text-sm font-semibold text-ink-primary">{label}</span>
          <p className="text-xs text-ink-muted">No voicing available.</p>
        </div>
      )}
      <div className="flex w-full max-w-[180px] flex-col gap-2">
        <Select.Root size="1" value={type} onValueChange={onTypeChange}>
          <Select.Trigger aria-label="Chord type" title="Chord type for this chord" className="w-full pointer-coarse:h-10" />
          <Select.Content position="popper">
            {typeOptions.map((t) => (
              <Select.Item key={t} value={t}>
                {formatChordLabel(note, t)}
              </Select.Item>
            ))}
          </Select.Content>
        </Select.Root>
        {allVoicings.length > 0 && (
          <Select.Root
            size="1"
            value={selected?.id}
            onValueChange={(id) => {
              const v = allVoicings.find((x) => x.id === id);
              if (v) onPositionChange(v);
            }}
          >
            <Select.Trigger aria-label="Position" title="Where on the neck to play this chord" className="w-full pointer-coarse:h-10" />
            <Select.Content position="popper">
              {voicings.map((v) => (
                <Select.Item key={v.id} value={v.id}>
                  {positionLabel(v)}
                </Select.Item>
              ))}
              {powerVoicings.length > 0 && (
                <>
                  {voicings.length > 0 && <Select.Separator />}
                  <Select.Group>
                    <Select.Label>Power chord</Select.Label>
                    {powerVoicings.map((v) => (
                      <Select.Item key={v.id} value={v.id}>
                        {powerPositionLabel(note, v)}
                      </Select.Item>
                    ))}
                  </Select.Group>
                </>
              )}
            </Select.Content>
          </Select.Root>
        )}
      </div>
    </Bento>
  );
}

/** Three bars, filled to the progression's energy. */
function EnergyMeter({ energy }: { energy: Energy }) {
  const level = ENERGY_LEVELS.indexOf(energy);
  return (
    <span
      className="inline-flex items-end gap-px"
      role="img"
      aria-label={`${ENERGY_LABEL[energy]} energy`}
      title={`${ENERGY_LABEL[energy]} energy`}
      data-energy={energy}
    >
      {ENERGY_LEVELS.map((_, i) => (
        <span
          key={i}
          className={`w-1 rounded-sm ${i <= level ? "bg-primary-solid" : "bg-line-subtle"}`}
          style={{ height: 4 + i * 3 }}
        />
      ))}
    </span>
  );
}

const chipClass = (active: boolean) =>
  `shrink-0 rounded-full border px-2.5 py-1 text-xs pointer-coarse:min-h-10 pointer-coarse:px-3.5 pointer-coarse:text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
    active
      ? "border-primary-solid bg-primary-solid/20 text-ink-primary"
      : "border-line-subtle text-ink-muted hover:bg-surface-overlay hover:text-ink-primary"
  }`;

export default function ProgressionsTool() {
  const {
    rootNote: selectedNote,
    chordType,
    useFlats,
    tuning,
    // Only the starting point: each chord card picks its own position.
    position: defaultFret,
  } = useGuitarSettings();

  // A minor chord type means a minor key: only progressions whose tonic is a
  // minor i, so picking A + Minor lists A minor progressions and nothing else.
  const keyMode = keyModeForChordType(chordType);

  // Browse by feeling first, then narrow by energy (and search for a style).
  const [feeling, setFeeling] = useState<FeelingFilter>(null);
  const [energy, setEnergy] = useState<Energy | null>(null);
  const [query, setQuery] = useState("");

  const inMode = useMemo(() => filterProgressions(PROGRESSIONS, { mode: keyMode }), [keyMode]);
  const visible = useMemo(
    () => filterProgressions(inMode, { feeling, energy, query }),
    [inMode, feeling, energy, query]
  );
  const groups = useMemo(() => groupByFeeling(visible), [visible]);
  const counts = useMemo(() => feelingCounts(inMode, { energy, query }), [inMode, energy, query]);
  const allCount = useMemo(() => filterProgressions(inMode, { energy, query }).length, [inMode, energy, query]);

  const [chosenProgressionName, setSelectedProgressionName] = useState("Four Chords");

  // Switching key mode or narrowing the filters can hide the chosen
  // progression; fall back to the first one that's showing rather than one in
  // the wrong mode. With nothing showing, keep the chords on screen.
  const selectedProgressionDef = useMemo(
    () =>
      visible.find((p) => p.name === chosenProgressionName) ??
      visible[0] ??
      inMode.find((p) => p.name === chosenProgressionName) ??
      inMode[0],
    [visible, inMode, chosenProgressionName]
  );
  const selectedProgressionName = selectedProgressionDef.name;

  // Per-chord type and position, scoped to the progression they were made on,
  // so picking another progression starts fresh without a reset effect.
  const [custom, setCustom] = useState<{ progression: string; byIndex: Record<number, ChordPick> }>({
    progression: selectedProgressionName,
    byIndex: {},
  });
  const picks = useMemo<Record<number, ChordPick>>(
    () => (custom.progression === selectedProgressionName ? custom.byIndex : {}),
    [custom, selectedProgressionName]
  );

  const chords = useMemo(
    () =>
      parseRomanPattern(selectedProgressionDef.pattern).map((c, i) => {
        const note = noteAtDegree(selectedNote, c.degree, useFlats);
        const pick = picks[i] ?? {};
        // Until a card says otherwise, the Chord Type setting fitted to the key:
        // Maj7 makes the major chords Maj7 and the minor ones m7.
        const type = pick.type ?? progressionChordType(c.quality, chordType);
        const voicings = getNeckVoicings(note, type, tuning);
        // Only ever picked by hand: the ladder the default position is found on
        // is the chord's own shapes, not these.
        const powerVoicings = getPowerChordVoicings(note, tuning);
        const power = powerVoicings.find((v) => v.id === pick.voicingId);
        const selected =
          power ??
          voicings.find((v) => v.id === pick.voicingId) ??
          voicings[anchorIndex(voicings, pick.fret !== undefined ? pick.fret : defaultFret)];
        return {
          ...c,
          note,
          type,
          voicings,
          powerVoicings,
          selected,
          isPower: power !== undefined,
          typeOptions: typeOptionsFor(c.quality),
        };
      }),
    [selectedProgressionDef, selectedNote, useFlats, chordType, tuning, defaultFret, picks]
  );

  const setPick = (index: number, pick: ChordPick) =>
    setCustom({ progression: selectedProgressionName, byIndex: { ...picks, [index]: pick } });

  // A new type keeps the hand where it was: the old shape's fret becomes the
  // target, and the new type's nearest shape is shown.
  // A power chord is the same whatever the type, so it stays picked.
  const changeType = (index: number, type: string) =>
    setPick(index, {
      type,
      voicingId: chords[index].isPower ? chords[index].selected?.id : undefined,
      fret: chords[index].selected?.startFret ?? picks[index]?.fret,
    });

  const changePosition = (index: number, v: NeckVoicing) =>
    setPick(index, { type: chords[index].type, voicingId: v.id, fret: v.startFret });

  const hasPicks = Object.keys(picks).length > 0;

  // Play mode steps through the list as it is showing, in the same order.
  const [playing, setPlaying] = useState(false);
  const ordered = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const playIndex = ordered.findIndex((p) => p.name === selectedProgressionName);
  const stepProgression = (delta: number) => {
    if (ordered.length === 0) return;
    const next = ordered[(Math.max(playIndex, 0) + delta + ordered.length) % ordered.length];
    setSelectedProgressionName(next.name);
  };

  // Start a song from what is on screen: this key, these chords as picked.
  const { user } = useAuth();
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const startSong = async () => {
    if (!user) {
      router.push(`/login?returnTo=${encodeURIComponent("/guitar/progressions")}`);
      return;
    }
    setSending(true);
    setSendError(null);
    const id = await insertSheet(
      user.id,
      songFromProgression({
        name: selectedProgressionDef.name,
        pattern: selectedProgressionDef.pattern,
        rootNote: selectedNote,
        minor: keyMode === "minor",
        chords: chords.map((c) => ({ note: c.note, type: c.type, power: c.isPower })),
      }),
      "progressions"
    ).catch(() => null);
    if (id) {
      router.push(`/songwriter/${id}/edit`);
    } else {
      setSending(false);
      setSendError("Could not create the song. Try again.");
    }
  };

  const filtered = feeling !== null || energy !== null || query.trim() !== "";
  const clearFilters = () => {
    setFeeling(null);
    setEnergy(null);
    setQuery("");
  };
  const chosenFeeling = feeling && feeling !== "popular" ? feelingById(feeling) : null;

  // Chips rather than a dropdown: the point is seeing every feeling at once,
  // with how many progressions each has at the chosen energy and key.
  const filterBar = (
    <div className="flex shrink-0 flex-col gap-2">
      {/* On a touch screen the feelings are one row to swipe through rather
          than five rows of small chips. */}
      <div
        className="flex flex-wrap gap-1.5 pointer-coarse:-mx-1 pointer-coarse:flex-nowrap pointer-coarse:overflow-x-auto pointer-coarse:px-1 pointer-coarse:pb-1 pointer-coarse:[scrollbar-width:none]"
        role="group"
        aria-label="Feeling"
      >
        <button type="button" aria-pressed={feeling === null} onClick={() => setFeeling(null)} className={chipClass(feeling === null)}>
          All feelings <span className="opacity-60">{allCount}</span>
        </button>
        <button
          type="button"
          aria-pressed={feeling === "popular"}
          disabled={counts.popular === 0 && feeling !== "popular"}
          onClick={() => setFeeling("popular")}
          className={chipClass(feeling === "popular")}
        >
          Most popular <span className="opacity-60">{counts.popular}</span>
        </button>
        {FEELINGS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={feeling === f.id}
            disabled={counts[f.id] === 0 && feeling !== f.id}
            onClick={() => setFeeling(feeling === f.id ? null : f.id)}
            title={f.blurb}
            data-feeling={f.id}
            className={chipClass(feeling === f.id)}
          >
            {f.label} <span className="opacity-60">{counts[f.id]}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Energy">
          <span className="text-xs text-ink-muted">Energy</span>
          <button type="button" aria-pressed={energy === null} onClick={() => setEnergy(null)} className={chipClass(energy === null)}>
            Any
          </button>
          {ENERGY_LEVELS.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={energy === e}
              onClick={() => setEnergy(energy === e ? null : e)}
              className={`${chipClass(energy === e)} inline-flex items-center gap-1.5`}
            >
              <EnergyMeter energy={e} /> {ENERGY_LABEL[e]}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search style, name or chords"
          aria-label="Search progressions"
          className="h-7 w-56 rounded-md border border-line-subtle bg-transparent px-2 text-xs text-ink-primary placeholder:text-ink-muted pointer-coarse:h-10 pointer-coarse:w-64 pointer-coarse:text-16"
        />
        <span className="text-xs text-ink-muted" aria-live="polite">
          {visible.length} {visible.length === 1 ? "progression" : "progressions"} in {selectedNote} {keyMode}
        </span>
        {filtered && (
          <Button variant="secondary" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
      {chosenFeeling && <p className="text-xs text-ink-muted">{chosenFeeling.blurb}</p>}
    </div>
  );

  // Sidebar rather than a dropdown: the whole point is scanning a feeling and
  // clicking through its progressions quickly, which a closed <select> can't do.
  const progressionContent = (
    <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
      <div
        className="flex max-h-64 min-h-0 shrink-0 flex-col overflow-y-auto rounded-lg border border-line-subtle md:max-h-none md:w-80"
        role="listbox"
        aria-label="Chord progressions by feeling"
      >
        <p className="border-b border-line-subtle px-3 py-2 text-xs text-ink-muted">
          {keyMode === "minor" ? "Minor" : "Major"}-key progressions in{" "}
          <span className="font-semibold text-ink-primary">
            {selectedNote} {keyMode}
          </span>
          . Change Chord Type in settings to switch.
        </p>
        {groups.length === 0 && (
          <p className="px-3 py-4 text-sm text-ink-muted">
            Nothing in {keyMode} matches these filters. Try another energy, or switch Chord Type to{" "}
            {keyMode === "minor" ? "a major" : "a minor"} type.
          </p>
        )}
        {groups.map((group) => (
          <div
            key={group.feeling.id}
            data-feeling-group={group.feeling.id}
            // Offscreen groups skip layout and paint until scrolled near:
            // the full list is ~400 rows and most of it starts out of view.
            className="[content-visibility:auto] [contain-intrinsic-size:auto_480px]"
          >
            <p
              className="sticky top-0 z-10 border-b border-line-subtle bg-surface-sunken px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
              title={group.feeling.blurb}
            >
              {group.feeling.label}
            </p>
            {group.items.map((p) => {
              const active = p.name === selectedProgressionName;
              return (
                <button
                  key={p.name}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedProgressionName(p.name)}
                  title={p.description}
                  className={`flex w-full items-start gap-2 border-l-2 px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-primary-solid bg-primary-solid/20"
                      : "border-transparent hover:bg-surface-overlay"
                  }`}
                >
                  {/* Chords first, name second: the pattern is what the list is
                      scanned for, so it gets the fixed column and the left
                      edge. Long ones wrap inside it rather than truncating —
                      half a progression is worse than a taller row. */}
                  <span className="w-24 shrink-0 pt-px font-mono text-[11px] leading-snug text-ink-muted">
                    {p.pattern}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink-primary">{p.name}</span>
                      <EnergyMeter energy={p.energy} />
                    </span>
                    <span className="block text-[11px] leading-snug text-ink-muted">{p.style}</span>
                    {/* Short-form songwriting themes this progression suits —
                        craft judgment, not research; see THEME_TAGS. Only the
                        "Most Popular" shortlist carries these. */}
                    {p.themes && p.themes.length > 0 && (
                      <span className="block text-[10px] leading-snug text-ink-muted">
                        {p.themes.join(" · ")}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 md:overflow-y-auto">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-ink-primary" data-testid="progression-name">
              {selectedProgressionDef.name}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink-muted" data-testid="progression-meta">
              <span>{feelingById(selectedProgressionDef.feeling).label}</span>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <EnergyMeter energy={selectedProgressionDef.energy} /> {ENERGY_LABEL[selectedProgressionDef.energy]} energy
              </span>
              <span aria-hidden>·</span>
              <span>{selectedProgressionDef.style}</span>
            </p>
            <p className="text-sm text-ink-muted">{selectedProgressionDef.description}</p>
            {/* Song examples — only the popular shortlist carries these; see
                the sourcing note in progressionCatalog.ts. Titles only. */}
            {selectedProgressionDef.songs && selectedProgressionDef.songs.length > 0 && (
              <p className="text-xs text-ink-muted">
                Heard in {selectedProgressionDef.songs.map((s) => `"${s}"`).join(", ")}
              </p>
            )}
            <p
              className="text-xs font-mono text-ink-muted"
              title="The Roman numeral pattern — each numeral represents a scale degree relative to the selected root note"
            >
              {selectedProgressionDef.pattern}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2">
            <Button variant="primary" size="lg" onClick={() => setPlaying(true)} data-testid="play-mode-open">
              <Play className="h-5 w-5" />
              Play mode
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="pointer-coarse:h-10 pointer-coarse:px-4"
              onClick={startSong}
              disabled={sending}
              title={user ? "Start a new song with these chords" : "Sign in to save songs"}
            >
              <FilePlus className="h-4 w-4" />
              {sending ? "Creating song…" : "Use in Songwriter"}
            </Button>
            {sendError && (
              <p className="text-xs text-danger" role="alert">
                {sendError}
              </p>
            )}
            <p className="max-w-[260px] text-xs text-ink-muted">
              Pick a type and position on each chord to build your own version. They start from Chord Type and
              Position in settings.
            </p>
            {hasPicks && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCustom({ progression: selectedProgressionName, byIndex: {} })}
              >
                Reset chords
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {chords.map((c, i) => (
            <ProgressionChordCard
              key={i}
              roman={c.roman}
              note={c.note}
              type={c.type}
              typeOptions={c.typeOptions}
              voicings={c.voicings}
              powerVoicings={c.powerVoicings}
              selected={c.selected}
              isPower={c.isPower}
              useFlats={useFlats}
              tuning={tuning}
              onTypeChange={(t) => changeType(i, t)}
              onPositionChange={(v) => changePosition(i, v)}
            />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <GuitarToolView
      title="Chord Progressions"
      actions={
        <Button variant="primary" size="lg" onClick={() => setPlaying(true)} aria-label="Open play mode">
          <Play className="h-5 w-5" />
          Play
        </Button>
      }
      tooltip="Progressions grouped by feeling, each with an energy level and the style it evokes, in your key. Pick a feeling and an energy to narrow the list. A minor Chord Type shows minor-key progressions and a major one shows major-key progressions. Each chord card has its own Chord Type and Position dropdowns, so you can build the progression chord by chord; they start from the settings."
    >
      {playing && (
        <PlayMode
          name={selectedProgressionDef.name}
          pattern={selectedProgressionDef.pattern}
          keyLabel={`${selectedNote} ${keyMode}`}
          position={playIndex >= 0 ? `${playIndex + 1} of ${ordered.length}` : ""}
          chords={chords.map((c) => ({
            roman: c.roman,
            label: c.isPower ? powerChordLabel(c.note) : formatChordLabel(c.note, c.type),
            shape: c.selected?.shape ?? null,
          }))}
          useFlats={useFlats}
          tuning={tuning}
          onPrev={() => stepProgression(-1)}
          onNext={() => stepProgression(1)}
          onExit={() => setPlaying(false)}
        />
      )}
      {/* A fixed height so the list and the chords scroll side by side. */}
      <div className="flex flex-col gap-4 md:h-[calc(100dvh-12rem)]">
        {filterBar}
        {progressionContent}
      </div>
    </GuitarToolView>
  );
}
