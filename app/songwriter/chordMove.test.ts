import { describe, expect, it } from "vitest";
import { moveChordBetweenLines, placeChordFromText, shownChordSpan, storedDropOffset } from "./chordMove";

describe("shownChordSpan", () => {
  it("counts the chords the sheet shows, not cue tags", () => {
    const line = "[drum] [G]Hello [C]there";
    const span = shownChordSpan(line, 1)!;
    expect(line.slice(span.start, span.end)).toBe("[C]");
  });
});

describe("storedDropOffset", () => {
  it("maps lyric characters straight across a plain line", () => {
    const line = "[G]Hello [C]there";
    // "Hello th|ere": 8 lyric characters in, no chords after them.
    expect(storedDropOffset(line, "Hello there", 8, 0)).toBe(line.indexOf("ere"));
  });

  it("lands in front of the first chord, or after it, as dropped", () => {
    expect(storedDropOffset("[G]Hello", "Hello", 0, 0)).toBe(0);
    expect(storedDropOffset("[G]Hello", "Hello", 0, 1)).toBe(3);
  });

  it("skips what the sheet hides: a time marker, cue tags, doubled spaces", () => {
    const line = "@0:12 [drum] Hello  [G]big world";
    const shown = "Hello big world"; // cue gone, spaces closed up, marker gone
    expect(storedDropOffset(line, shown, 0, 0)).toBe(6);
    expect(line.slice(storedDropOffset(line, shown, 10, 0))).toBe("world");
    expect(line.slice(storedDropOffset(line, shown, 6, 0))).toBe("[G]big world");
    expect(line.slice(storedDropOffset(line, shown, 6, 1))).toBe("big world");
  });

  it("goes to the end of the line past its last character", () => {
    expect(storedDropOffset("la la", "la la", 5, 0)).toBe(5);
    expect(storedDropOffset("", "", 0, 0)).toBe(0);
  });
});

describe("moveChordBetweenLines", () => {
  const song = ["[G]Hello [C]darling\nso [Am]long", "la [D7]la"];
  const at = (needle: string) => (line: string) => line.indexOf(needle);

  it("moves a chord to another line of the same section", () => {
    const out = moveChordBetweenLines(song, { sectionIndex: 0, lineIndex: 0 }, 1, { sectionIndex: 0, lineIndex: 1 }, at("long"))!;
    expect(out[0]).toBe("[G]Hello darling\nso [Am] [C] long");
    expect(out[1]).toBe(song[1]);
  });

  it("moves a chord into another section", () => {
    const out = moveChordBetweenLines(song, { sectionIndex: 1, lineIndex: 0 }, 0, { sectionIndex: 0, lineIndex: 0 }, at("darling"))!;
    expect(out).toEqual(["[G]Hello [C] [D7] darling\nso [Am]long", "la la"]);
  });

  it("moves a chord along its own line, read off the line before it left", () => {
    const out = moveChordBetweenLines(song, { sectionIndex: 0, lineIndex: 0 }, 0, { sectionIndex: 0, lineIndex: 0 }, at("darling"))!;
    expect(out[0].split("\n")[0]).toBe("Hello [C] [G] darling");
  });

  it("puts a chord on a blank line", () => {
    const out = moveChordBetweenLines(["[G]la\n"], { sectionIndex: 0, lineIndex: 0 }, 0, { sectionIndex: 0, lineIndex: 1 }, () => 0)!;
    expect(out).toEqual(["la\n[G]"]);
  });

  it("is no move when dropped on itself or when the chord isn't there", () => {
    const self = { sectionIndex: 0, lineIndex: 0 };
    expect(moveChordBetweenLines(song, self, 0, self, () => 1)).toBeNull();
    expect(moveChordBetweenLines(song, self, 5, self, () => 0)).toBeNull();
  });
});

describe("placeChordFromText", () => {
  it("saves the open line as typed, less the chord, and drops the chord elsewhere", () => {
    const out = placeChordFromText(["[G]la la\nmore", "x"], { sectionIndex: 0, lineIndex: 0 }, "la la la", "[Em]", { sectionIndex: 1, lineIndex: 0 }, () => 0)!;
    expect(out).toEqual(["la la la\nmore", "[Em] x"]);
  });
});
