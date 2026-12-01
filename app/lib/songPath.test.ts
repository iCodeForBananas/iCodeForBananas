import { describe, expect, it } from "vitest";
import { parseChordPro } from "./chordPro";
import {
  chordMidi,
  chordsInKey,
  defaultPlacement,
  keyLabel,
  moveChord,
  pickProgressions,
  pipeline,
  placeChords,
  stageOf,
  validPlacement,
  verseText,
} from "./songPath";
import { PROGRESSIONS } from "./progressionCatalog";

describe("chordsInKey", () => {
  it("names a progression's chords in a key", () => {
    expect(chordsInKey("I–V–vi–IV", "C").map((c) => c.symbol)).toEqual(["C", "G", "Am", "F"]);
    expect(chordsInKey("i–iv–VII–III", "A").map((c) => c.symbol)).toEqual(["Am", "Dm", "G", "C"]);
  });
  it("spells chords the way the key does", () => {
    expect(chordsInKey("i–v–VI–III", "C").map((c) => c.symbol)).toEqual(["Cm", "Gm", "Ab", "Eb"]);
    expect(chordsInKey("I–IV–V", "E").map((c) => c.symbol)).toEqual(["E", "A", "B"]);
  });
  it("keys a minor progression as minor", () => {
    expect(keyLabel("i–iv–VII–III", "A")).toBe("Am");
    expect(keyLabel("I–V–vi–IV", "G")).toBe("G");
  });
});

describe("pickProgressions", () => {
  it("offers only the chosen feeling, the same picks for the same seed", () => {
    const a = pickProgressions(PROGRESSIONS, "melancholy", 1);
    expect(a).toHaveLength(3);
    expect(a.every((p) => p.feeling === "melancholy")).toBe(true);
    expect(pickProgressions(PROGRESSIONS, "melancholy", 1)).toEqual(a);
  });
  it("gives a different set for another seed", () => {
    const seen = new Set([1, 2, 3, 4, 5].map((s) => pickProgressions(PROGRESSIONS, "joyful", s).map((p) => p.name).join()));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("placeChords", () => {
  it("spreads the chords evenly across the words", () => {
    expect(placeChords("lanterns on the water drifting out to sea", ["G", "D", "Em", "C"])).toBe(
      "[G]lanterns on [D]the water [Em]drifting out [C]to sea"
    );
  });
  it("never drops a chord on a short line", () => {
    expect(placeChords("hold on", ["G", "D", "Em", "C"])).toBe("[G]hold [D]on [Em] [C]");
    expect(placeChords("", ["G", "D"])).toBe("[G] [D]");
  });
  it("reads back as the same chords in order", () => {
    const text = verseText("one two three\nfour five six seven", ["C", "G", "Am"]);
    const song = parseChordPro(`{start_of_verse}\n${text}\n{end_of_verse}`);
    const chords = song.sections.flatMap((s) => s.lines).flatMap((l) => (l.kind === "lyric" ? l.segments : [])).map((s) => s.chord).filter(Boolean);
    expect(chords).toEqual(["C", "G", "Am", "C", "G", "Am"]);
  });
});

describe("chordMidi", () => {
  it("voices every chord in the same register with its quality", () => {
    expect(chordMidi("E", "Minor")).toEqual([40, 52, 55, 59, 64]);
    expect(chordMidi("D#", "Major")).toEqual([51, 63, 67, 70, 75]);
    for (const n of ["C", "F#", "Bb"]) {
      const [, r] = chordMidi(n, "Major");
      expect(r).toBeGreaterThanOrEqual(52);
      expect(r).toBeLessThan(64);
    }
  });
});

describe("pipeline", () => {
  it("puts finished first, then a take, then writing", () => {
    expect(stageOf(true, 0)).toBe("finished");
    expect(stageOf(false, 2)).toBe("recorded");
    expect(stageOf(undefined, 0)).toBe("writing");
  });
  it("groups songs by stage, newest first", () => {
    const song = (id: string, day: number, finished?: boolean) => ({
      id,
      updated_at: `2026-11-${String(day).padStart(2, "0")}T00:00:00Z`,
      metadata: finished ? { finished } : null,
    });
    const p = pipeline([song("a", 1), song("b", 5), song("c", 3), song("d", 2, true)], { c: 1 });
    expect(p.writing.map((s) => s.id)).toEqual(["b", "a"]);
    expect(p.recorded.map((s) => s.id)).toEqual(["c"]);
    expect(p.finished.map((s) => s.id)).toEqual(["d"]);
  });
});

describe("moving a chord", () => {
  it("starts from the even spread", () => {
    expect(defaultPlacement(8, 4)).toEqual([0, 2, 4, 6]);
    expect(defaultPlacement(2, 4)).toEqual([0, 1, 2, 2]);
  });

  it("puts a chord on the chosen word and writes it into the line", () => {
    const p = moveChord(defaultPlacement(8, 4), 1, 3);
    expect(p).toEqual([0, 3, 4, 6]);
    expect(placeChords("lanterns on the water drifting out to sea", ["G", "D", "Em", "C"], p)).toBe(
      "[G]lanterns on the [D]water [Em]drifting out [C]to sea"
    );
  });

  it("keeps the chords in playing order by taking neighbours along", () => {
    expect(moveChord([0, 2, 4, 6], 1, 5)).toEqual([0, 5, 5, 6]);
    expect(moveChord([0, 2, 4, 6], 3, 1)).toEqual([0, 1, 1, 1]);
    expect(placeChords("a b c d e f g h", ["G", "D", "Em", "C"], [0, 5, 5, 6])).toBe("[G]a b c d e [D][Em]f [C]g h");
  });

  it("can park a chord after the last word", () => {
    expect(placeChords("hold on tight", ["G", "D"], moveChord([0, 1], 1, 3))).toBe("[G]hold on tight [D]");
  });

  it("ignores a placement that no longer fits", () => {
    expect(validPlacement([0, 9], 3, 2)).toBeNull();
    expect(validPlacement([0, 1, 2], 3, 2)).toBeNull();
    expect(validPlacement([2, 1], 3, 2)).toBeNull();
    expect(placeChords("one two three", ["C", "G"], [0, 9])).toBe("[C]one [G]two three");
  });

  it("keeps a moved chord with its line by the line's text", () => {
    const text = verseText("first line here\nsecond line here", ["C", "G"], { "second line here": [1, 2] });
    expect(text).toBe("[C]first [G]line here\nsecond [C]line [G]here");
  });
});
