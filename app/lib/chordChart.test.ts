import { describe, expect, it } from "vitest";
import { parseChartChord } from "./chordChart";
import { getNeckVoicings, TYPE_GROUPS } from "./chordVoicings";

describe("parseChartChord", () => {
  it.each([
    ["C", "C", "Major"],
    ["Cmaj7", "C", "Maj7"],
    ["C major 7", "C", "Maj7"],
    ["CM7", "C", "Maj7"],
    ["Cm7", "C", "m7"],
    ["f#m", "F#", "Minor"],
    ["Bb sus4", "Bb", "Sus4"],
    ["E♭ add9", "Eb", "Add9"],
    ["AmM7", "A", "mMaj7"],
    ["G13", "G", "13"],
    ["Dm11", "D", "m11"],
  ])("reads %s", (raw, note, type) => {
    expect(parseChartChord(raw)).toEqual({ note, type });
  });

  it("refuses what isn't a chord it knows", () => {
    expect(parseChartChord("")).toBeNull();
    expect(parseChartChord("H7")).toBeNull();
    expect(parseChartChord("Cdim")).toBeNull();
  });
});

describe("the chart's voicings", () => {
  it("has at least one voicing for every root and every type it offers", () => {
    for (const root of ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]) {
      for (const type of TYPE_GROUPS.flatMap((g) => g.types)) {
        expect(getNeckVoicings(root, type).length, `${root} ${type}`).toBeGreaterThan(0);
      }
    }
  });

  it("gives C major 7 more than one way to play it", () => {
    expect(getNeckVoicings("C", "Maj7").length).toBeGreaterThan(1);
  });
});
