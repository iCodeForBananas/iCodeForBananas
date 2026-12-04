/**
 * Effects for takes on the web Recorder. The effects and preset chains are
 * the desktop app's (desktop/recorder/renderer/effects.js), so a preset
 * sounds the same in both. Takes are recorded dry and stay dry; effects are
 * heard on playback and baked in only when a mix is downloaded.
 *
 * Everything here is a function of its arguments, so it's covered by
 * effects.test.ts; the Web Audio half lives in effectsGraph.ts.
 */
import { PRESETS } from "@/desktop/recorder/renderer/effects.js";

export interface PresetOption {
  key: string;
  label: string;
}

/** Every preset chain, as the pickers list them. */
export const PRESET_OPTIONS: PresetOption[] = PRESETS.map((p: { key: string; label: string }) => ({ key: p.key, label: p.label }));

/** A preset key per input; "" is none (dry). */
export interface FxSettings {
  input1: string;
  input2: string;
}

export const DEFAULT_FX: FxSettings = { input1: "", input2: "" };

/** Keeps only keys that are still presets, so old saved settings can't name one that's gone. */
export function cleanFx(raw: Partial<FxSettings> | null | undefined): FxSettings {
  const ok = (k: unknown) => (typeof k === "string" && PRESET_OPTIONS.some((p) => p.key === k) ? k : "");
  return { input1: ok(raw?.input1), input2: ok(raw?.input2) };
}

export function presetFor(input: 1 | 2, fx: FxSettings): string {
  return input === 1 ? fx.input1 : fx.input2;
}

/** True when nothing would change the sound, so playback can use the plain files. */
export function isDry(fx: FxSettings): boolean {
  return !fx.input1 && !fx.input2;
}

/** One recorded channel and the input it came from. */
export interface Track {
  /** Index into the take's files. */
  file: number;
  /** Channel within that file. */
  channel: number;
  input: 1 | 2;
}

/**
 * Which input each channel of a take is. A "Stereo" file is Input 1 on the
 * left and Input 2 on the right; "Input 2" is Input 2; anything else (Input
 * 1, a sketch from the home page) counts as Input 1.
 */
export function tracksFor(files: { label: string; channels: number }[]): Track[] {
  const tracks: Track[] = [];
  files.forEach((f, file) => {
    if (f.label === "Stereo" && f.channels >= 2) {
      tracks.push({ file, channel: 0, input: 1 }, { file, channel: 1, input: 2 });
    } else {
      tracks.push({ file, channel: 0, input: f.label === "Input 2" ? 2 : 1 });
    }
  });
  return tracks;
}
