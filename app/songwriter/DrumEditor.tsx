"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { Download, Volume2 } from "lucide-react";
import { Select, Text } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { ACCENT_GROUPS, auditionAccent } from "./accents";
import {
  CELL_HIT,
  CELL_OFF,
  CELL_SOFT,
  CUSTOM_PATTERN,
  GRID_LANES,
  LANE_LABELS,
  PATTERN_GROUPS,
  STEPS_PER_BAR,
  auditionTrack,
  effectiveGrid,
  emptyGrid,
  gridFromPattern,
  gridsEqual,
  laneLevel,
  type DrumGrid,
  type GridLane,
} from "./DrumMachine";
import { useKitStep } from "./KitPlayer";
import {
  KIT_LAYERS,
  KIT_PRESETS,
  LAYER_LABELS,
  PRESET_GROUPS,
  applyPreset,
  hasLayer,
  kitIsSilent,
  matchesPreset,
  toggleLayer,
  type KitSettings,
} from "./kit";
import { KIT_RENDER_SECONDS, kitWavFileName, renderKitToWav } from "./kitRender";
import styles from "./songwriter.module.css";
import { useSongbookPortal } from "./portal";

/** The dropdown's value for a kit that no longer is any one preset. */
const CUSTOM_KIT = "__custom";

/**
 * Which kit to play, as one dropdown. Picking a preset sets the beat, the
 * voices and the layers all at once; editing anything after that is what the
 * controls under it are for. The tempo is the song's and stays as it was.
 */
export function KitPresetSelect({
  kit,
  onChange,
}: {
  kit: KitSettings;
  onChange: (next: KitSettings) => void;
}) {
  const portal = useSongbookPortal();
  const edited = kit.preset !== null && !matchesPreset(kit);
  return (
    <div className={styles.group}>
      <h3 className={styles.panelH}>Kit</h3>
      <Select.Root
        value={kit.preset ?? CUSTOM_KIT}
        onValueChange={(name) => {
          const preset = KIT_PRESETS.find((p) => p.name === name);
          if (!preset) return;
          onChange(applyPreset(preset));
        }}
      >
        <Select.Trigger aria-label='Kit' className='w-full' />
        <Select.Content position='popper' container={portal}>
          {kit.preset === null && <Select.Item value={CUSTOM_KIT}>Custom kit</Select.Item>}
          {PRESET_GROUPS.map((g) => (
            <Select.Group key={g.label}>
              <Select.Label>{g.label}</Select.Label>
              {g.items.map((preset) => (
                <Select.Item key={preset.name} value={preset.name}>
                  {preset.name}
                </Select.Item>
              ))}
            </Select.Group>
          ))}
        </Select.Content>
      </Select.Root>
      {edited && <span className={styles.kitSummary}>Edited from {kit.preset}</span>}
    </div>
  );
}

/**
 * Everything the kit can be told, laid out down the Drums panel: the beat as
 * a step grid, the pattern it started from, each track's level, the groove,
 * the voices, which layers play, and the kit as a WAV. Edits land
 * on the kit as they are made, so there is nothing to save.
 */
const COARSE = "(pointer: coarse)";
const subscribeCoarse = (onChange: () => void) => {
  const mq = window.matchMedia(COARSE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
/** Whether the main pointer is a finger. False on the server. */
function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribeCoarse, () => window.matchMedia(COARSE).matches, () => false);
}

export default function DrumControls({
  kit,
  onChange,
  bpm,
  playing,
  songTitle,
}: {
  kit: KitSettings;
  onChange: (next: KitSettings) => void;
  bpm: number;
  playing: boolean;
  songTitle?: string | null;
}) {
  // Select menus portal to <body> unless told otherwise, which is outside the
  // scoped tokens; this keeps them inside the Songbook subtree.
  const portal = useSongbookPortal();
  const [track, setTrack] = useState<GridLane>("kick");
  const step = useKitStep();

  const grid = useMemo(() => effectiveGrid(kit.drums), [kit.drums]);
  const library = useMemo(() => gridFromPattern(kit.drums.pattern), [kit.drums.pattern]);
  const edited = kit.drums.steps !== null && !gridsEqual(grid, library);

  const setGrid = (next: DrumGrid) => {
    // Landing back on the library pattern by hand drops the override, so the
    // beat goes back to being the named pattern rather than "edited".
    const steps = gridsEqual(next, library) ? null : next;
    onChange({ ...kit, drums: { ...kit.drums, steps } });
  };
  const cycle = (lane: GridLane, i: number) => {
    const next = { ...grid, [lane]: [...grid[lane]] };
    const v = grid[lane][i];
    next[lane][i] = v === CELL_OFF ? CELL_HIT : v === CELL_HIT ? CELL_SOFT : CELL_OFF;
    setGrid(next);
  };
  const setLevel = (lane: GridLane, level: number) =>
    onChange({ ...kit, drums: { ...kit.drums, levels: { ...kit.drums.levels, [lane]: level } } });

  const selected = LANE_LABELS[track];

  // A finger needs a bigger target than a pointer: on a touch screen each lane
  // splits into two rows of eight steps, each cell full height.
  const touch = useCoarsePointer();
  const half = STEPS_PER_BAR / 2;
  const halves: [number, number][] = touch ? [[0, half], [half, STEPS_PER_BAR]] : [[0, STEPS_PER_BAR]];

  return (
    <>
      <div className={styles.group}>
        <h3 className={styles.panelH}>Beat</h3>
        <div className={`${styles.pSeq} ${touch ? styles.pSeqTouch : ""}`}>
          {GRID_LANES.map((lane) => (
            <div key={lane} className={styles.pLane}>
              {halves.map(([from, to]) => (
                <div
                  key={from}
                  className={styles.pRow}
                  style={{ gridTemplateColumns: `${touch ? 64 : 52}px repeat(${to - from}, minmax(0, 1fr))` }}
                >
                  {from === 0 ? (
                    <button
                      data-track='songwriter.drum-editor.track'
                      type='button'
                      className={`${styles.pTrk} ${lane === track ? styles.trkOn : ""}`}
                      aria-pressed={lane === track}
                      onClick={() => {
                        setTrack(lane);
                        auditionTrack(lane, kit.drums);
                      }}
                    >
                      {LANE_LABELS[lane]}
                    </button>
                  ) : (
                    <span className={styles.pHalf} aria-hidden>
                      {from + 1}–{to}
                    </span>
                  )}
                  {grid[lane].slice(from, to).map((cell, j) => {
                    const i = from + j;
                    return (
                      <button
                        data-track='songwriter.drum-editor.cycle'
                        key={i}
                        type='button'
                        className={[
                          styles.pSt,
                          cell === CELL_HIT ? styles.stFull : cell === CELL_SOFT ? styles.stSoft : "",
                          i % 4 === 0 ? styles.stDown : "",
                          j > 0 && i % 4 === 0 ? styles.pGrp : "",
                          playing && step === i ? styles.stNow : "",
                        ].join(" ")}
                        onClick={() => cycle(lane, i)}
                        aria-label={`${LANE_LABELS[lane]} step ${i + 1}, ${cell === CELL_HIT ? "hit" : cell === CELL_SOFT ? "soft" : "off"}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className={styles.legend}>
          <span>
            <span className={styles.sw} style={{ background: "var(--ds-color-primary-solid)" }} />
            Hit
          </span>
          <span>
            <span className={styles.sw} style={{ background: "color-mix(in srgb, var(--ds-color-primary-solid) 38%, var(--ds-color-surface-sunken))" }} />
            Soft
          </span>
          <span>Tap a step to cycle hit, soft, off.</span>
        </div>
        <span className={styles.field}>Pattern</span>
        <div className='flex items-center gap-2'>
          <Select.Root
            value={kit.drums.pattern}
            onValueChange={(pattern) => onChange({ ...kit, drums: { ...kit.drums, pattern, steps: null } })}
          >
            <Select.Trigger aria-label='Drum pattern' className='min-w-0 flex-1' />
            <Select.Content position='popper' container={portal}>
              {kit.drums.pattern === CUSTOM_PATTERN && <Select.Item value={CUSTOM_PATTERN}>{CUSTOM_PATTERN}</Select.Item>}
              {PATTERN_GROUPS.map((g) => (
                <Select.Group key={g.label}>
                  <Select.Label>{g.label}</Select.Label>
                  {g.items.map((item) => (
                    <Select.Item key={item.name} value={item.name}>
                      {item.name}
                    </Select.Item>
                  ))}
                </Select.Group>
              ))}
            </Select.Content>
          </Select.Root>
          <Button
            data-track='songwriter.drum-editor.put-the-beat-back'
            variant='secondary'
            size='md'
            disabled={!edited}
            onClick={() => onChange({ ...kit, drums: { ...kit.drums, steps: null } })}
            title='Put the beat back the way the pattern has it'
          >
            Reset
          </Button>
        </div>
      </div>

      <div className={styles.group}>
        <div className={styles.libRow}>
          <h3 className={styles.panelH}>Sound · {selected}</h3>
          <Button data-track='songwriter.drum-editor.hear' variant='secondary' size='md' onClick={() => auditionTrack(track, kit.drums)} aria-label={`Hear ${selected}`}>
            <Volume2 className='h-[18px] w-[18px]' />
          </Button>
        </div>
        <label className={styles.sl}>
          <span className={styles.slRow}>
            <span>Level</span>
            <span className={styles.slValue}>{Math.round(laneLevel(kit.drums, track) * 100)}</span>
          </span>
          <input
            data-track='songwriter.drum-editor.level'
            className={styles.vol}
            type='range'
            min={0}
            max={100}
            value={Math.round(laneLevel(kit.drums, track) * 100)}
            onChange={(e) => setLevel(track, Number(e.target.value) / 100)}
          />
        </label>
        <Button data-track='songwriter.drum-editor.clear-row' variant='secondary' size='md' onClick={() => setGrid({ ...grid, [track]: Array(STEPS_PER_BAR).fill(CELL_OFF) })}>
          Clear {selected} row
        </Button>
      </div>

      <div className={styles.group}>
        <h3 className={styles.panelH}>Voices</h3>
        <div className={styles.choiceRow}>
          <span className={styles.field}>Kick</span>
          <div className={styles.segctl} role='group' aria-label='Kick voice'>
            {(
              [
                ["folk", "Acoustic"],
                ["808", "808"],
              ] as const
            ).map(([value, label]) => (
              <ToggleButton data-track='songwriter.drum-editor.change' size='md' pressed={kit.drums.kick === value}
                key={value}
                onClick={() => onChange({ ...kit, drums: { ...kit.drums, kick: value } })}
              >
                {label}
              </ToggleButton>
            ))}
          </div>
        </div>
        <label className={styles.field}>
          Percussion part
          <Select.Root
            value={kit.drums.shimmer}
            onValueChange={(shimmer) => {
              onChange({ ...kit, drums: { ...kit.drums, shimmer } });
              auditionAccent(shimmer, 120);
            }}
          >
            <Select.Trigger aria-label='Percussion part' className='w-full' />
            <Select.Content position='popper' container={portal}>
              {ACCENT_GROUPS.map((g) => (
                <Select.Group key={g.label}>
                  <Select.Label>{g.label}</Select.Label>
                  {g.items.map((item) => (
                    <Select.Item key={item.name} value={item.name}>
                      {item.name}
                    </Select.Item>
                  ))}
                </Select.Group>
              ))}
            </Select.Content>
          </Select.Root>
        </label>
      </div>

      <div className={styles.group}>
        <h3 className={styles.panelH}>Layers</h3>
        <div className={styles.layerRow}>
          {KIT_LAYERS.map((layer) => (
            <ToggleButton data-track='songwriter.drum-editor.change-2' size='md' pressed={hasLayer(kit, layer)}
              key={layer}
              onClick={() => onChange(toggleLayer(kit, layer))}
            >
              {LAYER_LABELS[layer]}
            </ToggleButton>
          ))}
        </div>
        <label className={styles.sl}>
          <span className={styles.slRow}>
            <span>Volume</span>
            <span className={styles.slValue}>{Math.round(kit.drums.volume * 100)}</span>
          </span>
          <input
            data-track='songwriter.drum-editor.volume'
            className={styles.vol}
            type='range'
            min={0}
            max={100}
            value={Math.round(kit.drums.volume * 100)}
            onChange={(e) => onChange({ ...kit, drums: { ...kit.drums, volume: Number(e.target.value) / 100 } })}
          />
        </label>
      </div>

      <div className={styles.group}>
        <KitDownload kit={kit} bpm={bpm} songTitle={songTitle} />
        <Button data-track='songwriter.drum-editor.clear-every-step-the-swing' variant='secondary' size='md'
          onClick={() =>
            onChange({
              ...kit,
              drums: { ...kit.drums, steps: emptyGrid(), swing: 0, levels: {} },
            })
          }
          title='Clear every step, the swing and the levels'
        >
          Start blank
        </Button>
      </div>
    </>
  );
}

/**
 * The kit as a file, rendered faster than real time. The button says what it is
 * doing, and a failure is said out loud beneath it rather than producing a click
 * that quietly yields no file.
 */
function KitDownload({
  kit,
  bpm,
  songTitle,
}: {
  kit: KitSettings;
  bpm: number;
  songTitle?: string | null;
}) {
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const silent = kitIsSilent(kit);

  const download = async () => {
    setRendering(true);
    setError(null);
    try {
      const wav = await renderKitToWav({ kit, bpm });
      const url = URL.createObjectURL(wav);
      const link = Object.assign(document.createElement("a"), {
        href: url,
        download: kitWavFileName(songTitle, kit, bpm),
      });
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className={styles.downloadRow}>
      <Button
        data-track='songwriter.drum-editor.download'
        type='button'
        variant='secondary'
        disabled={silent || rendering}
        onClick={download}
        title={silent ? "Switch a layer on first" : `Render ${KIT_RENDER_SECONDS} seconds of this kit as a WAV`}
      >
        <Download className='h-4 w-4' />
        {rendering ? "Rendering…" : `Download ${KIT_RENDER_SECONDS} seconds`}
      </Button>
      {error && (
        <Text size='1' color='red'>
          Couldn’t render the kit: {error}
        </Text>
      )}
    </div>
  );
}
