import { describe, expect, it } from "vitest";
import { cleanChord, collectChords, replaceChord } from "./chordReplace";

describe("collectChords", () => {
  it("counts each chord and skips section headers", () => {
    expect(collectChords("[Chorus]\n[G]Hey [D]there [G]you")).toEqual([
      { chord: "D", count: 1 },
      { chord: "G", count: 2 },
    ]);
  });
});

describe("replaceChord", () => {
  it("swaps every instance and only that chord", () => {
    expect(replaceChord("[G]a [Gm]b [ G ]c", "G", "A")).toBe("[A]a [Gm]b [A]c");
  });
  it("leaves a section header with the same name alone", () => {
    expect(replaceChord("[Bridge]\n[Bridge]x", "Bridge", "C")).toBe("[Bridge]\n[Bridge]x");
  });
});

describe("cleanChord", () => {
  it("drops brackets and spaces", () => {
    expect(cleanChord(" [Am7] ")).toBe("Am7");
  });
});
