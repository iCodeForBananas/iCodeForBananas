import { describe, expect, it } from "vitest";
import { weakSpots, type AnswerRow } from "./weakSpots";

const row = (chord: string, correct: boolean, picked = chord, kind: AnswerRow["kind"] = "name-it"): AnswerRow => ({
  chord_id: `${chord}|grip`,
  chord_name: chord,
  kind,
  correct,
  picked_name: picked,
});

describe("weakSpots", () => {
  it("leaves out chords never missed", () => {
    expect(weakSpots([row("G", true), row("G", true)])).toEqual([]);
  });

  it("ranks by miss rate, not one unlucky try", () => {
    const rows = [
      row("C", false, "Am"),
      row("F", false, "Fmaj7"), row("F", false, "Fmaj7"), row("F", false, "Dm"), row("F", true), row("F", true),
    ];
    expect(weakSpots(rows).map((s) => s.name)).toEqual(["F", "C"]);
  });

  it("names what it's most often mistaken for and the weaker direction", () => {
    const rows = [
      row("F", false, "Fmaj7", "find-it"), row("F", false, "Fmaj7", "find-it"), row("F", false, "Dm", "name-it"), row("F", true, "F", "name-it"),
    ];
    const [f] = weakSpots(rows);
    expect(f).toMatchObject({ attempts: 4, misses: 3, accuracy: 0.25, confusedWith: "Fmaj7", weakerAt: "find-it" });
  });

  it("keeps to the limit", () => {
    const rows = ["A", "B", "C", "D"].map((c) => row(c, false, "E"));
    expect(weakSpots(rows, 2)).toHaveLength(2);
  });
});
