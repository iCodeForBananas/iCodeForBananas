import { describe, expect, it } from "vitest";
import {
  chordsInKey,
  keyForProgression,
  parseSongKey,
  pinnedFromMetadata,
  resolvePinned,
  togglePin,
} from "./pinnedProgressions";
import { PROGRESSIONS } from "../lib/progressionCatalog";

describe("pinned progressions", () => {
  it("reads the pins off metadata, ignoring junk and repeats", () => {
    expect(pinnedFromMetadata(null)).toEqual([]);
    expect(pinnedFromMetadata({ progressions: "Four Chords" } as never)).toEqual([]);
    expect(pinnedFromMetadata({ progressions: ["Four Chords", 3, "", "Four Chords", "The Lift"] } as never)).toEqual([
      "Four Chords",
      "The Lift",
    ]);
  });

  it("pins at the end and unpins in place", () => {
    expect(togglePin(["A", "B"], "C")).toEqual(["A", "B", "C"]);
    expect(togglePin(["A", "B", "C"], "B")).toEqual(["A", "C"]);
  });

  it("resolves names to catalog entries in pin order, dropping unknown names", () => {
    const [a, b] = [PROGRESSIONS[3], PROGRESSIONS[0]];
    expect(resolvePinned([a.name, "No Such Progression", b.name]).map((p) => p.name)).toEqual([a.name, b.name]);
  });
});

describe("chords in the song's key", () => {
  it("reads the sheet's key, after transposition", () => {
    expect(parseSongKey("G")).toEqual({ tonic: "G", mode: "major" });
    expect(parseSongKey("F#m")).toEqual({ tonic: "F#", mode: "minor" });
    expect(parseSongKey("G", 2)).toEqual({ tonic: "A", mode: "major" });
    expect(parseSongKey("")).toBeNull();
    expect(parseSongKey("whatever")).toBeNull();
  });

  it("spells a major progression in a major key", () => {
    expect(chordsInKey("I–V–vi–IV", { tonic: "G", mode: "major" })).toEqual(["G", "D", "Em", "C"]);
    expect(chordsInKey("I–V–vi–IV", { tonic: "Eb", mode: "major" })).toEqual(["Eb", "Bb", "Cm", "Ab"]);
  });

  it("spells borrowed and diminished chords", () => {
    expect(chordsInKey("I–bVII–IV", { tonic: "D", mode: "major" })).toEqual(["D", "C", "G"]);
    expect(chordsInKey("i–VI–III–VII", { tonic: "A", mode: "minor" })).toEqual(["Am", "F", "C", "G"]);
    expect(chordsInKey("vii°–I", { tonic: "C", mode: "major" })).toEqual(["Bdim", "C"]);
  });

  it("moves a progression in the other mode to the relative key", () => {
    expect(keyForProgression("i–VI–III–VII", { tonic: "C", mode: "major" })).toEqual({ tonic: "A", mode: "minor" });
    expect(keyForProgression("I–V–vi–IV", { tonic: "E", mode: "minor" })).toEqual({ tonic: "G", mode: "major" });
    expect(keyForProgression("i–iv–v", { tonic: "F", mode: "major" })).toEqual({ tonic: "D", mode: "minor" });
    expect(keyForProgression("I–IV–V", { tonic: "D", mode: "minor" })).toEqual({ tonic: "F", mode: "major" });
  });

  it("plays in C, or A minor, when the song has no key", () => {
    expect(keyForProgression("I–IV–V", null)).toEqual({ tonic: "C", mode: "major" });
    expect(keyForProgression("i–iv–v", null)).toEqual({ tonic: "A", mode: "minor" });
  });

  it("spells every progression in the catalog as chords the sheet can read", () => {
    for (const p of PROGRESSIONS) {
      const chords = chordsInKey(p.pattern, keyForProgression(p.pattern, { tonic: "G", mode: "major" }));
      for (const c of chords) expect(c, `${p.name}: ${p.pattern}`).toMatch(/^[A-G][b#]?(m|dim)?$/);
    }
  });
});
