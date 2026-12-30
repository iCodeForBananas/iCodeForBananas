"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus, Play, Plus, X } from "lucide-react";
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
  filterProgressions,
  type Energy,
  type FeelingFilter,
} from "@/app/lib/progressionCatalog";
import {
  GENRES,
  chordCount,
  countBy,
  filterBrowse,
  genresOf,
  groupProgressions,
  type GenreId,
  type SortOrder,
} from "@/app/lib/progressionBrowse";
import { nextChordSuggestions } from "@/app/lib/nextChords";
import {
  TYPE_GROUPS,
  formatChordLabel,
  getNeckVoicings,
  getPowerChordVoicings,
  type NeckVoicing,
} from "@/app/lib/chordVoicings";
import { powerChordLabel } from "@/app/lib/powerChords";
import { updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import { keysForVoice, pitchClassName, VOICE_TYPES } from "@/app/lib/voiceRange";
import { flatToSharp, sharpToFlat } from "@/app/lib/chordShapes";
import type { GuitarTuning } from "@/app/lib/tunings";
import { Bento } from "@/app/components/ui/bento";
import { Button } from "@/app/components/ui/button";
import ChordDiagram from "@/app/components/ChordDiagram";
import GuitarToolView from "@/app/components/guitar/GuitarToolView";
import { useAuth } from "@/app/hooks/useAuth";
import { insertSheet } from "@/app/music/songwriter/useLibrary";
import { songFromProgression } from "@/app/music/songwriter/fromProgression";
import PlayMode from "./PlayMode";
import { shapeMidi, strum } from "@/app/lib/strum";
import { ordinal } from "@/app/components/guitar/GuitarSettingsPanel";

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
  onRemove,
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
  /** Set on a chord added from the suggestions: takes it back off. */
  onRemove?: () => void;
}) {
  const shape = selected?.shape ?? null;
  const label = isPower ? powerChordLabel(note) : formatChordLabel(note, type);
  const allVoicings = [...voicings, ...powerVoicings];

  return (
    <Bento className={`relative flex flex-col items-center gap-2 ${onRemove ? "ring-1 ring-primary-solid/50" : ""}`}>
      {onRemove && (
        <button
          data-track='progressions.remove-added'
          type="button"
          onClick={onRemove}
          aria-label={`Remove added ${roman}`}
          title="Remove this added chord"
          className="absolute right-1.5 top-1.5 rounded-md p-1 text-ink-muted hover:bg-surface-overlay hover:text-ink-primary pointer-coarse:p-2"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <span
        className="text-xs font-semibold tracking-wider text-ink-muted"
        title="Scale degree of this chord within the key — case shows major/minor (e.g. vi vs VI), ° shows diminished"
      >
        {roman}
      </span>
      {shape ? (
        // The diagram sizes itself to the card's width, so it's never cut off.
        <div className="flex w-full justify-center [container-type:inline-size]">
          <ChordDiagram
            shape={shape}
            label={label}
            useFlats={useFlats}
            tuning={tuning}
            fit
            onPlay={() => strum(shapeMidi(shape.frets, tuning.midi))}
          />
        </div>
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

/** Radix Select can't hold an empty value, so "no filter" is this. */
const ANY = "any";

/** One labelled dropdown in the filter bar. */
function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; count?: number; disabled?: boolean; title?: string }[];
}) {
  const active = value !== ANY && value !== "roman";
  return (
    <label className="flex min-w-0 flex-col gap-0.5">
      <span className="text-12 font-semibold uppercase tracking-wider text-ink-muted">{label}</span>
      <Select.Root size="2" value={value} onValueChange={onChange}>
        <Select.Trigger
          aria-label={label}
          variant={active ? "soft" : "surface"}
          className="w-full min-w-36 pointer-coarse:h-10"
        />
        <Select.Content position="popper">
          {options.map((o) => (
            <Select.Item key={o.value} value={o.value} disabled={o.disabled} title={o.title}>
              {o.label}
              {o.count !== undefined && <span className="ml-1.5 opacity-60">{o.count}</span>}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    </label>
  );
}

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

  // One bar of filters: search, feeling, energy, genre, length, and a sort.
  const [feeling, setFeeling] = useState<FeelingFilter>(null);
  const [energy, setEnergy] = useState<Energy | null>(null);
  const [genre, setGenre] = useState<GenreId | null>(null);
  const [length, setLength] = useState<number | null>(null);
  const [sort, setSort] = useState<SortOrder>("roman");
  const [query, setQuery] = useState("");
  // A voice type doesn't hide progressions (Roman numerals have no pitch); it
  // puts them in a key that voice can sing over.
  const [voice, setVoice] = useState<string | null>(null);
  const voiceKeys = useMemo(() => (voice ? keysForVoice(voice) : []), [voice]);
  const keyLabel = (pc: number) => {
    const sharp = pitchClassName(pc);
    return useFlats ? (sharpToFlat[sharp] ?? sharp) : sharp;
  };
  const currentPc = useMemo(() => {
    const sharp = flatToSharp[selectedNote] ?? selectedNote;
    return ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"].indexOf(sharp);
  }, [selectedNote]);
  const chooseVoice = (name: string | null) => {
    setVoice(name);
    if (!name) return;
    const keys = keysForVoice(name);
    // Stay in the current key if it already suits the voice well.
    const keep = keys.find((k) => k.pitchClass === currentPc && k.fit === "great");
    if (!keep && keys[0]) updateGuitarSettings({ rootNote: keyLabel(keys[0].pitchClass) });
  };

  const inMode = useMemo(() => filterProgressions(PROGRESSIONS, { mode: keyMode }), [keyMode]);
  const filter = useMemo(() => ({ feeling, energy, genre, chords: length, query }), [feeling, energy, genre, length, query]);
  const visible = useMemo(() => filterBrowse(inMode, filter), [inMode, filter]);
  const groups = useMemo(() => groupProgressions(visible, sort, PROGRESSIONS, feeling === "popular" ? null : feeling), [visible, sort, feeling]);

  // Each dropdown's counts: what picking that option would show, the other filters as they are.
  const counts = useMemo(
    () => ({
      feeling: countBy(inMode, { ...filter, feeling: null }, (p) => [...p.feelings, ...(p.popular ? ["popular"] : []), ANY]),
      energy: countBy(inMode, { ...filter, energy: null }, (p) => [p.energy, ANY]),
      genre: countBy(inMode, { ...filter, genre: null }, (p) => [...genresOf(p), ANY]),
      chords: countBy(inMode, { ...filter, chords: null }, (p) => [String(chordCount(p)), ANY]),
    }),
    [inMode, filter]
  );
  const lengths = useMemo(() => [...new Set(inMode.map(chordCount))].sort((a, b) => a - b), [inMode]);

  const [chosenProgressionName, setSelectedProgressionName] = useState("Four Chords");

  // Switching key mode or narrowing the filters can hide the chosen
  // progression; fall back to the first one that's showing rather than one in
  // the wrong mode. With nothing showing, keep the chords on screen.
  // The list in the order it shows, which play mode also steps through.
  const ordered = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const selectedProgressionDef = useMemo(
    () =>
      ordered.find((p) => p.name === chosenProgressionName) ??
      ordered[0] ??
      inMode.find((p) => p.name === chosenProgressionName) ??
      inMode[0],
    [ordered, inMode, chosenProgressionName]
  );
  const selectedProgressionName = selectedProgressionDef.name;

  // Per-chord type and position, scoped to the progression they were made on,
  // so picking another progression starts fresh without a reset effect.
  // Chords added from the suggestions ride along in the same scope.
  const [custom, setCustom] = useState<{ progression: string; byIndex: Record<number, ChordPick>; added: string[] }>({
    progression: selectedProgressionName,
    byIndex: {},
    added: [],
  });
  const own = custom.progression === selectedProgressionName;
  const picks = useMemo<Record<number, ChordPick>>(() => (own ? custom.byIndex : {}), [own, custom]);
  const added = useMemo<string[]>(() => (own ? custom.added : []), [own, custom]);
  const baseLength = selectedProgressionDef.pattern.split("–").length;
  // The progression as it is being played: the catalog's chords, then any added.
  const pattern = useMemo(
    () => [selectedProgressionDef.pattern, ...added].join("–"),
    [selectedProgressionDef, added]
  );
  const suggestions = useMemo(() => nextChordSuggestions(pattern, PROGRESSIONS), [pattern]);
  const addChord = (roman: string) =>
    setCustom({ progression: selectedProgressionName, byIndex: picks, added: [...added, roman] });
  const removeLastAdded = () => {
    const { [baseLength + added.length - 1]: _dropped, ...rest } = picks;
    void _dropped;
    setCustom({ progression: selectedProgressionName, byIndex: rest, added: added.slice(0, -1) });
  };

  const chords = useMemo(
    () =>
      parseRomanPattern(pattern).map((c, i) => {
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
    [pattern, selectedNote, useFlats, chordType, tuning, defaultFret, picks]
  );

  const setPick = (index: number, pick: ChordPick) =>
    setCustom({ progression: selectedProgressionName, byIndex: { ...picks, [index]: pick }, added });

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

  const hasPicks = Object.keys(picks).length > 0 || added.length > 0;

  // Play mode steps through the list as it is showing, in the same order.
  const [playing, setPlaying] = useState(false);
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
      router.push(`/login?returnTo=${encodeURIComponent("/music/progressions")}`);
      return;
    }
    setSending(true);
    setSendError(null);
    const id = await insertSheet(
      user.id,
      songFromProgression({
        name: selectedProgressionDef.name,
        pattern,
        rootNote: selectedNote,
        minor: keyMode === "minor",
        chords: chords.map((c) => ({ note: c.note, type: c.type, power: c.isPower })),
      }),
      "progressions"
    ).catch(() => null);
    if (id) {
      router.push(`/music/songwriter/${id}/edit`);
    } else {
      setSending(false);
      setSendError("Could not create the song. Try again.");
    }
  };

  const filtered = feeling !== null || energy !== null || genre !== null || length !== null || query.trim() !== "";
  const clearFilters = () => {
    setFeeling(null);
    setEnergy(null);
    setGenre(null);
    setLength(null);
    setQuery("");
    setVoice(null);
  };
  const chosenFeeling = feeling && feeling !== "popular" ? feelingById(feeling) : null;

  const filterBar = (
    <div className="flex shrink-0 flex-col gap-2">
      <div
        className="grid grid-cols-2 items-end gap-2 rounded-lg border border-line-subtle bg-surface-sunken p-2 sm:grid-cols-3 lg:flex lg:flex-wrap"
        role="search"
        aria-label="Filter progressions"
      >
        <label className="col-span-2 flex min-w-0 flex-col gap-0.5 sm:col-span-3 lg:min-w-56 lg:flex-1">
          <span className="text-12 font-semibold uppercase tracking-wider text-ink-muted">Search</span>
          <input
            data-track='progressions.search-progressions'
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Style, name or chords"
            aria-label="Search progressions"
            className="h-8 w-full rounded-md border border-line-subtle bg-surface-raised px-2 text-sm text-ink-primary placeholder:text-ink-muted pointer-coarse:h-10 pointer-coarse:text-16"
          />
        </label>
        <FilterSelect
          label="Feeling"
          value={feeling ?? ANY}
          onChange={(v) => setFeeling(v === ANY ? null : (v as FeelingFilter))}
          options={[
            { value: ANY, label: "All feelings", count: counts.feeling.get(ANY) ?? 0 },
            { value: "popular", label: "Most popular", count: counts.feeling.get("popular") ?? 0 },
            ...FEELINGS.map((f) => {
              const n = counts.feeling.get(f.id) ?? 0;
              return { value: f.id, label: f.label, count: n, disabled: n === 0 && feeling !== f.id, title: f.blurb };
            }),
          ]}
        />
        <FilterSelect
          label="Energy"
          value={energy ?? ANY}
          onChange={(v) => setEnergy(v === ANY ? null : (v as Energy))}
          options={[
            { value: ANY, label: "Any energy", count: counts.energy.get(ANY) ?? 0 },
            ...ENERGY_LEVELS.map((e) => {
              const n = counts.energy.get(e) ?? 0;
              return { value: e, label: ENERGY_LABEL[e], count: n, disabled: n === 0 && energy !== e };
            }),
          ]}
        />
        <FilterSelect
          label="Genre"
          value={genre ?? ANY}
          onChange={(v) => setGenre(v === ANY ? null : (v as GenreId))}
          options={[
            { value: ANY, label: "All genres", count: counts.genre.get(ANY) ?? 0 },
            ...GENRES.map((g) => {
              const n = counts.genre.get(g.id) ?? 0;
              return { value: g.id, label: g.label, count: n, disabled: n === 0 && genre !== g.id };
            }),
          ]}
        />
        <FilterSelect
          label="Chords"
          value={length === null ? ANY : String(length)}
          onChange={(v) => setLength(v === ANY ? null : Number(v))}
          options={[
            { value: ANY, label: "Any length", count: counts.chords.get(ANY) ?? 0 },
            ...lengths.map((n) => {
              const c = counts.chords.get(String(n)) ?? 0;
              return { value: String(n), label: `${n} chords`, count: c, disabled: c === 0 && length !== n };
            }),
          ]}
        />
        <FilterSelect
          label="Voice"
          value={voice ?? ANY}
          onChange={(v) => chooseVoice(v === ANY ? null : v)}
          options={[
            { value: ANY, label: "Any voice" },
            ...VOICE_TYPES.map((v) => ({ value: v.name, label: v.name, title: `Puts the progressions in a key that suits a ${v.name.toLowerCase()}` })),
          ]}
        />
        <FilterSelect
          label="Sort"
          value={sort}
          onChange={(v) => setSort(v as SortOrder)}
          options={[
            { value: "roman", label: "By Roman numerals" },
            { value: "feeling", label: "By feeling" },
            { value: "popular", label: "Most popular first" },
            { value: "rare", label: "Rarely used first" },
          ]}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-xs text-ink-muted" aria-live="polite">
          {visible.length} {visible.length === 1 ? "progression" : "progressions"} in {selectedNote} {keyMode}
        </span>
        {filtered && (
          <Button data-track='progressions.clear-filters' variant="secondary" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
        {chosenFeeling && <p className="text-xs text-ink-muted">{chosenFeeling.blurb}</p>}
      </div>
      {voice && voiceKeys.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`Keys for ${voice.toLowerCase()}`}>
          <span className="text-xs text-ink-muted">Keys for {voice.toLowerCase()}:</span>
          {voiceKeys.map((k) => {
            const on = k.pitchClass === currentPc;
            return (
              <button
                data-track='progressions.update-guitar-settings'
                key={k.pitchClass}
                type="button"
                aria-pressed={on}
                onClick={() => updateGuitarSettings({ rootNote: keyLabel(k.pitchClass) })}
                title={k.fit === "great" ? "Sits right in the middle of the range" : "Fits, a little off-centre"}
                className={`rounded-full px-2.5 py-0.5 text-xs transition-colors pointer-coarse:px-3 pointer-coarse:py-1.5 pointer-coarse:text-sm ${
                  on
                    ? "bg-primary-solid text-ink-on-primary"
                    : k.fit === "great"
                      ? "bg-surface-overlay text-ink-primary hover:bg-surface-raised"
                      : "text-ink-muted hover:text-ink-primary"
                }`}
              >
                {keyLabel(k.pitchClass)}
              </button>
            );
          })}
        </div>
      )}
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
            Nothing in {keyMode} matches these filters. Loosen one, or switch Chord Type to{" "}
            {keyMode === "minor" ? "a major" : "a minor"} type.
          </p>
        )}
        {groups.map((group) => (
          <div
            key={group.id}
            data-group={group.id}
            // Offscreen groups skip layout and paint until scrolled near:
            // the full list is ~400 rows and most of it starts out of view.
            className="[content-visibility:auto] [contain-intrinsic-size:auto_480px]"
          >
            <p
              className="sticky top-0 z-10 border-b border-line-subtle bg-surface-sunken px-3 py-2 text-12 font-semibold uppercase tracking-wider text-ink-muted"
              title={group.blurb}
            >
              {group.label}
            </p>
            {group.items.map((p) => {
              const active = p.name === selectedProgressionName;
              return (
                <button
                  data-track='progressions.selected-progression-name'
                  key={p.name}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => setSelectedProgressionName(p.name)}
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
                  <span className="w-24 shrink-0 pt-px font-mono text-12 leading-snug text-ink-muted">
                    {p.pattern}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-ink-primary">{p.name}</span>
                      <EnergyMeter energy={p.energy} />
                    </span>
                    <span className="block text-12 leading-snug text-ink-muted">{p.style}</span>
                    {/* Short-form songwriting themes this progression suits —
                        craft judgment, not research; see THEME_TAGS. Only the
                        "Most Popular" shortlist carries these. */}
                    {p.themes && p.themes.length > 0 && (
                      <span className="block text-12 leading-snug text-ink-muted">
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
              <span>{selectedProgressionDef.feelings.map((id) => feelingById(id).label).join(", ")}</span>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <EnergyMeter energy={selectedProgressionDef.energy} /> {ENERGY_LABEL[selectedProgressionDef.energy]} energy
              </span>
              <span aria-hidden>·</span>
              <span>{selectedProgressionDef.style}</span>
            </p>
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
              {pattern}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-start gap-2">
            <Button data-track='progressions.play-mode' variant="primary" size="lg" onClick={() => setPlaying(true)} data-testid="play-mode-open">
              <Play className="h-5 w-5" />
              Play mode
            </Button>
            <Button
              data-track='progressions.start-song'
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
                data-track='progressions.reset-chords'
                variant="secondary"
                size="sm"
                onClick={() => setCustom({ progression: selectedProgressionName, byIndex: {}, added: [] })}
              >
                Reset chords
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start">
          <div
            className="grid min-w-0 flex-1 gap-4"
            style={{ gridTemplateColumns: "repeat(auto-fit, minmax(176px, 1fr))" }}
          >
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
                onRemove={i === chords.length - 1 && added.length > 0 ? removeLastAdded : undefined}
              />
            ))}
          </div>

          {/* What could come next: tap one to add it to the end. Ranked by
              what follows this chord across the catalog (see nextChords.ts). */}
          <aside
            data-track-view='progressions.chords-that-could-come-next'
            className="flex shrink-0 flex-col gap-2 rounded-lg border border-line-subtle p-3 2xl:w-64"
            aria-label="Chords that could come next"
          >
            <div>
              <p className="text-sm font-semibold text-ink-primary">What could come next</p>
              <p className="text-xs text-ink-muted">
                After {chords[chords.length - 1].roman}, in the catalog&apos;s {keyMode}-key progressions. Tap to add.
              </p>
            </div>
            <ul className="flex flex-col gap-1">
              {suggestions.map((n) => {
                const c = parseRomanPattern([pattern, n.roman].join("–")).at(-1)!;
                const note = noteAtDegree(selectedNote, c.degree, useFlats);
                const label = formatChordLabel(note, progressionChordType(c.quality, chordType));
                const pct = n.share >= 0.01 ? `${Math.round(n.share * 100)}%` : n.count > 0 ? "<1%" : "";
                return (
                  <li key={n.roman}>
                    <button
                      data-track='progressions.add-chord'
                      type="button"
                      onClick={() => addChord(n.roman)}
                      className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-surface-overlay pointer-coarse:py-2.5"
                      title={pct ? `Follows ${chords[chords.length - 1].roman} in ${pct} of the catalog's ${keyMode}-key progressions` : undefined}
                    >
                      <span className="w-10 shrink-0 font-mono text-xs text-ink-muted">{n.roman}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink-primary">{label}</span>
                        <span className="block text-12 text-ink-muted">{n.role}</span>
                      </span>
                      {pct && (
                        <span className="flex w-14 shrink-0 flex-col items-end gap-0.5">
                          <span className="text-12 tabular-nums text-ink-muted">{pct}</span>
                          <span className="h-1 w-full overflow-hidden rounded-full bg-line-subtle">
                            <span className="block h-full bg-primary-solid" style={{ width: `${Math.max(4, n.share * 100)}%` }} />
                          </span>
                        </span>
                      )}
                      <Plus className="h-4 w-4 shrink-0 text-ink-muted group-hover:text-ink-primary" aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );

  return (
    <GuitarToolView
      title="Chord Progressions"
      actions={
        <Button data-track='progressions.open-play-mode' variant="primary" size="lg" onClick={() => setPlaying(true)} aria-label="Open play mode">
          <Play className="h-5 w-5" />
          Play
        </Button>
      }
      tooltip="Progressions grouped by feeling, each with an energy level and the style it evokes, in your key. Pick a feeling and an energy to narrow the list. A minor Chord Type shows minor-key progressions and a major one shows major-key progressions. Each chord card has its own Chord Type and Position dropdowns, so you can build the progression chord by chord; they start from the settings."
    >
      {playing && (
        <PlayMode
          name={selectedProgressionDef.name}
          pattern={pattern}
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
