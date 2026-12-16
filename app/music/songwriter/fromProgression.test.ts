import { describe, expect, it } from "vitest";
import { parseChord, parseKey } from "@/app/lib/harmony";
import { TYPE_GROUPS } from "@/app/lib/chordVoicings";
import { chordSymbol, songFromProgression } from "./fromProgression";
import { sheetToSong } from "./song";
import { defaultSections } from "./defaultTemplate";

describe("chordSymbol", () => {
  it("turns every chord type the tools offer into a symbol the grammar reads", () => {
    for (const type of [...TYPE_GROUPS.flatMap((g) => [...g.types]), "Diminished"]) {
      const symbol = chordSymbol("C", type);
      expect(parseChord(symbol), `${type} -> ${symbol}`).not.toBeNull();
    }
  });

  it("writes the common ones the usual way", () => {
    expect(chordSymbol("A", "Minor")).toBe("Am");
    expect(chordSymbol("C", "Major")).toBe("C");
    expect(chordSymbol("F#", "Maj7")).toBe("F#maj7");
    expect(chordSymbol("B", "Diminished")).toBe("Bdim");
    expect(chordSymbol("E", "Minor", true)).toBe("E5");
  });
});

describe("songFromProgression", () => {
  const song = songFromProgression({
    name: "Four Chords",
    pattern: "I V vi IV",
    rootNote: "C",
    minor: false,
    chords: [
      { note: "C", type: "Major" },
      { note: "G", type: "Major" },
      { note: "A", type: "Minor" },
      { note: "F", type: "Maj7" },
    ],
  });

  it("titles and keys the song", () => {
    expect(song.title).toBe("Four Chords");
    expect(parseKey(song.key)).toEqual({ pitchClass: 0, minor: false });
    expect(songFromProgression({ ...{ name: "x", pattern: "i", rootNote: "A", minor: true, chords: [] } }).key).toBe("Am");
  });

  it("reads back as a song whose verse carries the chords in order", () => {
    const parsed = sheetToSong(song);
    const chords = parsed.sections
      .flatMap((s) => s.lines)
      .flatMap((l) => ("segments" in l ? l.segments : []))
      .map((seg) => seg.chord)
      .filter(Boolean);
    expect(chords).toEqual(["C", "G", "Am", "Fmaj7"]);
  });

  it("lays out the default template with the chords in the first verse", () => {
    expect(song.sections.map((s) => s.label)).toEqual(defaultSections().map((s) => s.label));
    const filled = song.sections.filter((s) => s.content);
    expect(filled.map((s) => s.label)).toEqual(["VERSE 1"]);
    expect(filled[0].content).toBe("[C] [G] [Am] [Fmaj7]");
  });
});
