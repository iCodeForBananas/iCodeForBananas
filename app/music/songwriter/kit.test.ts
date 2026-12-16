import { describe, expect, it } from "vitest";
import {
  CUSTOM_PATTERN,
  DEFAULT_DRUM_SETTINGS,
  DRUM_PATTERNS,
  GRID_LANES,
  STEPS_PER_BAR,
  effectiveGrid,
  emptyGrid,
  formatDrumSettings,
  gridFromPattern,
  gridsEqual,
  normalizeDrumSettings,
  parseDrumSettingsLine,
  type DrumSettings,
} from "./DrumMachine";
import {
  DEFAULT_KIT,
  KIT_LAYERS,
  KIT_PRESETS,
  applyPreset,
  kitFromMetadata,
  kitIsSilent,
  kitPresetProblems,
  kitToMetadata,
  matchesPreset,
  presetByName,
  toggleLayer,
  type KitSettings,
} from "./kit";

/** A beat nobody would arrive at by picking a library pattern. */
const WRITTEN = (() => {
  const grid = emptyGrid();
  grid.kick = [1,0,0,1, 0,0,1,0, 0,0,1,0, 0,1,0,0];
  grid.snare = [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1];
  grid.hihat = [1,1,0,1, 1,0,1,1, 1,1,0,1, 1,0,1,0];
  grid.clap = [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,0,0];
  return grid;
})();

describe("drum grid", () => {
  it("plays the library pattern when nothing has been edited", () => {
    const settings: DrumSettings = { ...DEFAULT_DRUM_SETTINGS, pattern: "Boom Bap" };
    const played = effectiveGrid(settings);
    const library = DRUM_PATTERNS.find((p) => p.name === "Boom Bap")!;
    expect(played.kick).toEqual(library.kick);
    expect(played.snare).toEqual(library.snare);
    expect(played.hihat).toEqual(library.hihat);
  });

  it("puts a library pattern's claps on beats 2 and 4, where the layer always had them", () => {
    const clap = gridFromPattern("Folk Stomp").clap;
    expect(clap.map((v, i) => (v ? i : -1)).filter((i) => i >= 0)).toEqual([4, 12]);
  });

  it("plays the edited steps over the pattern they came from", () => {
    const settings: DrumSettings = { ...DEFAULT_DRUM_SETTINGS, pattern: "Boom Bap", steps: WRITTEN };
    expect(gridsEqual(effectiveGrid(settings), WRITTEN)).toBe(true);
  });

  it("round-trips a written beat through the song text", () => {
    const settings: DrumSettings = {
      ...DEFAULT_DRUM_SETTINGS,
      pattern: CUSTOM_PATTERN,
      steps: WRITTEN,
      kick: "808",
      volume: 0.65,
    };
    const parsed = parseDrumSettingsLine(formatDrumSettings(settings));
    expect(parsed).not.toBeNull();
    expect(parsed!.pattern).toBe(CUSTOM_PATTERN);
    expect(parsed!.kick).toBe("808");
    expect(parsed!.volume).toBeCloseTo(0.65, 2);
    expect(gridsEqual(parsed!.steps!, WRITTEN)).toBe(true);
  });

  it("still reads a Drums line that names a snare voice, and no longer writes one", () => {
    for (const voice of ["brush snare", "regular snare", "brushed snare"]) {
      const parsed = parseDrumSettingsLine(`Drums: Boom Bap, 808 kick, ${voice}, Tambourine, 65%`);
      expect(parsed).not.toBeNull();
      expect(parsed!.pattern).toBe("Boom Bap");
      expect(parsed!.kick).toBe("808");
      expect(parsed!.shimmer).toBe("Tambourine");
      expect(parsed!.volume).toBeCloseTo(0.65, 2);
      expect(parsed).not.toHaveProperty("snare");
    }
    // A pattern with "Brush" in its name is still the pattern, not a snare.
    expect(parseDrumSettingsLine("Drums: Brush Shuffle, folk kick, 70%")!.pattern).toBe("Brush Shuffle");
    expect(formatDrumSettings(DEFAULT_DRUM_SETTINGS)).not.toMatch(/snare/i);
  });

  it("leaves a picked pattern's steps out of the text, so revising the library still reaches it", () => {
    const line = formatDrumSettings({ ...DEFAULT_DRUM_SETTINGS, pattern: "Boom Bap" });
    expect(line).not.toMatch(/[ksh]=/);
    expect(parseDrumSettingsLine(line)!.steps).toBeNull();
  });

  it("reads a song written before the grid existed", () => {
    const before = { pattern: "Boom Bap", kick: "808", snare: "brush", shimmer: "Air Sparkle", volume: 0.5 };
    const settings = normalizeDrumSettings(before);
    expect(settings.steps).toBeNull();
    expect(settings.pattern).toBe("Boom Bap");
    // The snare voice it was saved with is not carried: there is one snare.
    expect(settings).not.toHaveProperty("snare");
    expect(gridsEqual(effectiveGrid(settings), gridFromPattern("Boom Bap"))).toBe(true);
  });

  it("keeps a stored grid to sixteen 0/1 steps a lane, whatever was stored", () => {
    const settings = normalizeDrumSettings({
      pattern: "Boom Bap",
      steps: { kick: [1, "yes", 0, null, 3], snare: "nonsense", hihat: new Array(40).fill(1) },
    });
    expect(settings.steps).not.toBeNull();
    for (const lane of GRID_LANES) {
      expect(settings.steps![lane]).toHaveLength(STEPS_PER_BAR);
      expect(settings.steps![lane].every((v) => v === 0 || v === 1)).toBe(true);
    }
    expect(settings.steps!.kick.slice(0, 5)).toEqual([1, 1, 0, 0, 1]);
    expect(settings.steps!.hihat.every((v) => v === 1)).toBe(true);
  });
});

describe("kit presets", () => {
  it("every preset names a pattern, an accent and levels that exist", () => {
    expect(kitPresetProblems()).toEqual([]);
  });

  it("applying one sets the whole kit", () => {
    const trap = presetByName("Trap 808")!;
    const kit = applyPreset(trap);

    expect(kit.preset).toBe("Trap 808");
    expect(kit.drums.pattern).toBe(trap.pattern);
    expect(kit.drums.kick).toBe("808");
    expect(kit.drums.shimmer).toBe(trap.shimmer);
    expect(kit.drums.volume).toBe(trap.drumVolume);
    expect(kit.layers).toEqual(trap.layers);
  });

  it("only ever switches on layers the kit still has", () => {
    for (const preset of KIT_PRESETS) {
      for (const layer of preset.layers) expect(KIT_LAYERS).toContain(layer);
    }
  });

  it("drops an edited beat when a preset is applied, so the name and the sound agree", () => {
    expect(applyPreset(presetByName("Disco")!).drums.steps).toBeNull();
  });

  it("knows when a kit still matches the preset it names", () => {
    const kit = applyPreset(presetByName("Boom Bap")!);
    expect(matchesPreset(kit)).toBe(true);

    const nudged = { ...kit, drums: { ...kit.drums, volume: 0.42 } };
    expect(matchesPreset(nudged)).toBe(false);

    const restepped = { ...kit, drums: { ...kit.drums, steps: WRITTEN } };
    expect(matchesPreset(restepped)).toBe(false);

    const relayered: KitSettings = { ...kit, layers: [...kit.layers, "shimmer"] };
    expect(matchesPreset(relayered)).toBe(false);
  });
});

describe("presets that used to brush the snare", () => {
  it("apply with the one snare there is, and still match themselves", () => {
    for (const name of ["Folk Stomp", "Campfire", "Neo Soul", "Quiet Storm", "Bossa Nova"]) {
      const kit = applyPreset(presetByName(name)!);
      expect(kit.drums).not.toHaveProperty("snare");
      expect(matchesPreset(kit)).toBe(true);
    }
  });
});

describe("kit storage", () => {
  it("round-trips through the metadata keys the song already used", () => {
    const kit = applyPreset(presetByName("Neo Soul")!);
    const restored = kitFromMetadata(kitToMetadata(kit));
    expect(restored).toEqual(kit);
  });

  it("opens a sheet that predates the kit with its old sound and nothing playing", () => {
    const kit = kitFromMetadata({
      drums: { pattern: "Disco Floor", kick: "808", snare: "brush", volume: 0.6 },
    });
    expect(kit.preset).toBeNull();
    expect(kit.layers).toEqual([]);
    expect(kit.drums.pattern).toBe("Disco Floor");
    expect(kit.drums.kick).toBe("808");
    expect(kitIsSilent(kit)).toBe(true);
  });

  it("ignores the drone, and the pad before it, that a sheet may still be carrying", () => {
    const stored = {
      drums: { pattern: "Boom Bap" },
      subBass: { notes: "E D C B", tone: "round", octave: 2 },
      strings: { mode: "drone", style: "lush", volume: 0.4 },
      drone: { key: "Am", style: "organ", volume: 0.2 },
      kit: { layers: ["drum", "sub", "strings", "drone"] },
    };
    const kit = kitFromMetadata(stored);
    expect(kit.layers).toEqual(["drum"]);
    expect(kit).not.toHaveProperty("drone");
    // Writing it back names only the keys the kit owns, so the row keeps the
    // drone, pad and sub bass it had rather than having them cleared out from
    // under it.
    expect(Object.keys(kitToMetadata(kit)).sort()).toEqual(["drums", "kit"]);
  });

  it("opens a sheet saved on a preset that no longer exists as a custom kit, sounding the same", () => {
    const kit = kitFromMetadata({
      drums: { pattern: "Heartbeat", kick: "folk", volume: 0.6 },
      kit: { preset: "Drone & Pulse", layers: ["drum", "drone"] },
    });
    expect(kit.preset).toBeNull();
    expect(kit.layers).toEqual(["drum"]);
    expect(kit.drums.pattern).toBe("Heartbeat");
    expect(kit.drums.volume).toBe(0.6);
  });

  it("keeps the layer order the app renders in, whatever order they were stored", () => {
    const kit = kitFromMetadata({ kit: { layers: ["shimmer", "drum", "nonsense"] } });
    expect(kit.layers).toEqual(["drum", "shimmer"]);
  });

  it("adds and removes one layer without disturbing the others", () => {
    let kit: KitSettings = { ...DEFAULT_KIT, layers: ["drum", "shimmer"] };
    kit = toggleLayer(kit, "claps");
    expect(kit.layers).toEqual(["drum", "claps", "shimmer"]);
    kit = toggleLayer(kit, "shimmer");
    expect(kit.layers).toEqual(["drum", "claps"]);
  });
});
