import { describe, expect, it } from "vitest";
import { progressionKeyMode } from "./chordProgressions";
import { PROGRESSIONS } from "./progressionCatalog";
import { chordRole, nextChordSuggestions } from "./nextChords";

describe("nextChordSuggestions", () => {
  it("ranks what follows the last chord across the catalog, most common first", () => {
    const next = nextChordSuggestions("I–V–vi–IV", PROGRESSIONS);
    expect(next.length).toBeGreaterThan(2);
    const counts = next.map((n) => n.count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    // After IV in a major key, going home or up to V is what the catalog does most.
    expect(next.slice(0, 2).map((n) => n.roman)).toEqual(expect.arrayContaining(["I"]));
    expect(next.every((n) => n.roman !== "IV")).toBe(true);
  });

  it("stays in the progression's key mode", () => {
    const next = nextChordSuggestions("i–VI–III–VII", PROGRESSIONS);
    for (const n of next) expect(progressionKeyMode(`i–${n.roman}`)).toBe("minor");
    expect(next.map((n) => n.roman)).toContain("i");
  });

  it("gives shares that add up to no more than one", () => {
    const total = nextChordSuggestions("I–IV–V", PROGRESSIONS, 50).reduce((a, n) => a + n.share, 0);
    expect(total).toBeCloseTo(1, 5);
  });

  it("falls back to the key's anchors for a chord the catalog never uses", () => {
    expect(nextChordSuggestions("I–#V", PROGRESSIONS).map((n) => n.roman)).toEqual(["I", "IV", "V", "vi"]);
  });

  it("names what each move does", () => {
    expect(chordRole("I", "major")).toBe("Resolves home");
    expect(chordRole("V", "minor")).toBe("Builds tension");
    expect(chordRole("bVII", "major")).toBe("Borrowed colour");
  });
});
