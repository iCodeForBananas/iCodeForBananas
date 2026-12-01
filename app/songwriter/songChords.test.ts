import { describe, expect, it } from "vitest";
import { parseChordPro } from "@/app/lib/chordPro";
import { songChords } from "./songChords";

const song = parseChordPro(`{title: Test}
{key: G}
{start_of_verse}
[G]Lanterns on the [D]water, [Em7]drifting out to [C]sea
[G]Every boat that [D/F#]leaves here, [Cadd9]carries part of [G]me
[C7#11]something odd
{end_of_verse}`);

describe("songChords", () => {
  it("lists each chord once, in the order it first appears", () => {
    expect(songChords(song).map((c) => c.symbol)).toEqual(["G", "D", "Em7", "C", "D/F#", "Cadd9", "C7#11"]);
  });

  it("finds a shape for the chords the library knows", () => {
    const by = Object.fromEntries(songChords(song).map((c) => [c.symbol, c.shape]));
    expect(by["G"]?.frets).toHaveLength(6);
    expect(by["C"]?.frets).toEqual([-1, 3, 2, 0, 1, 0]);
    expect(by["Em7"]).not.toBeNull();
    expect(by["Cadd9"]).not.toBeNull();
    // A slash chord draws the chord above the bass note.
    expect(by["D/F#"]).toEqual(by["D"]);
    // No shape for an altered chord: named, not drawn.
    expect(by["C7#11"]).toBeNull();
  });

  it("follows a transposition", () => {
    const up2 = songChords(song, 2);
    expect(up2.slice(0, 4).map((c) => c.symbol)).toEqual(["A", "E", "F#m7", "D"]);
    expect(up2[0].shape?.frets).toEqual(songChords(parseChordPro("{start_of_verse}\n[A]x\n{end_of_verse}"))[0].shape?.frets);
  });
});
