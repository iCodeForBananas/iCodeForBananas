import { describe, expect, it } from "vitest";
import { cleanFx, isDry, PRESET_OPTIONS, presetFor, tracksFor } from "./effects";

describe("tracksFor", () => {
  it("splits a stereo take into Input 1 (left) and Input 2 (right)", () => {
    expect(tracksFor([{ label: "Stereo", channels: 2 }])).toEqual([
      { file: 0, channel: 0, input: 1 },
      { file: 0, channel: 1, input: 2 },
    ]);
  });

  it("reads separate files by their label", () => {
    expect(tracksFor([{ label: "Input 1", channels: 1 }, { label: "Input 2", channels: 1 }])).toEqual([
      { file: 0, channel: 0, input: 1 },
      { file: 1, channel: 0, input: 2 },
    ]);
    expect(tracksFor([{ label: "Input 2", channels: 1 }])).toEqual([{ file: 0, channel: 0, input: 2 }]);
  });

  it("treats a sketch as Input 1", () => {
    expect(tracksFor([{ label: "Sketch", channels: 1 }])).toEqual([{ file: 0, channel: 0, input: 1 }]);
  });
});

describe("effect settings", () => {
  it("offers the desktop app's presets, Hayd and Ed Sheeran chains among them", () => {
    const keys = PRESET_OPTIONS.map((p) => p.key);
    expect(keys).toEqual(expect.arrayContaining(["haydguitar", "haydvocal", "edstrum", "edloop", "edvocal"]));
  });

  it("drops presets that no longer exist", () => {
    expect(cleanFx({ input1: "edstrum", input2: "gone" })).toEqual({ input1: "edstrum", input2: "" });
    expect(cleanFx(null)).toEqual({ input1: "", input2: "" });
  });

  it("is dry with nothing picked", () => {
    expect(isDry({ input1: "", input2: "" })).toBe(true);
    expect(isDry({ input1: "", input2: "haydvocal" })).toBe(false);
    expect(presetFor(2, { input1: "edstrum", input2: "haydvocal" })).toBe("haydvocal");
  });
});
