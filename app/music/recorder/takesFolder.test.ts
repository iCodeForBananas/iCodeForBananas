import { describe, expect, it } from "vitest";
import { freeName, takeFileNames } from "./takesFolder";
import type { Take } from "./takesStore";

const wav = () => new Blob([], { type: "audio/wav" });
const take = (name: string, labels: string[]): Take => ({
  id: "t",
  name,
  createdAt: 0,
  durationSec: 1,
  sampleRate: 48000,
  bitDepth: 24,
  files: labels.map((label) => ({ label, blob: wav() })),
});

describe("freeName", () => {
  it("keeps a name nothing has", () => {
    expect(freeName("Take 1.wav", new Set(["Take 2.wav"]))).toBe("Take 1.wav");
  });

  it("numbers a name that is taken, before the extension", () => {
    expect(freeName("Take 1.wav", new Set(["Take 1.wav"]))).toBe("Take 1 (2).wav");
    expect(freeName("Take 1.wav", new Set(["Take 1.wav", "Take 1 (2).wav"]))).toBe("Take 1 (3).wav");
  });

  it("treats names that differ only in case as the same file", () => {
    expect(freeName("take 1.WAV", new Set(["Take 1.wav"]))).toBe("take 1 (2).WAV");
  });

  it("handles a name with no extension", () => {
    expect(freeName("notes", new Set(["notes"]))).toBe("notes (2)");
  });
});

describe("takeFileNames", () => {
  it("names a single file after the take", () => {
    expect(takeFileNames(take("My Song · Take 1", ["Stereo"]))).toEqual(["My Song · Take 1.wav"]);
  });

  it("labels each file when the inputs were recorded separately", () => {
    expect(takeFileNames(take("Take 2", ["Input 1", "Input 2"]))).toEqual(["Take 2 - Input 1.wav", "Take 2 - Input 2.wav"]);
  });

  it("takes out characters a file name cannot have", () => {
    expect(takeFileNames(take("A/B: 3:15 PM", ["Stereo"]))).toEqual(["A-B- 3-15 PM.wav"]);
  });
});
