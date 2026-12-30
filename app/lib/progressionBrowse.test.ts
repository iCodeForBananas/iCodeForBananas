import { describe, expect, it } from "vitest";
import { PROGRESSIONS } from "./progressionCatalog";
import {
  GENRES,
  chordCount,
  countBy,
  filterBrowse,
  genresOf,
  groupProgressions,
  popularityOf,
} from "./progressionBrowse";

const byName = (name: string) => PROGRESSIONS.find((p) => p.name === name)!;

describe("genres", () => {
  it("puts every progression in at least one genre", () => {
    for (const p of PROGRESSIONS) expect(genresOf(p).length, `${p.name} (${p.style})`).toBeGreaterThan(0);
  });

  it("gives every genre something to show", () => {
    for (const g of GENRES) expect(PROGRESSIONS.some((p) => genresOf(p).includes(g.id)), g.label).toBe(true);
  });

  it("files a combined style under each of its genres", () => {
    expect(genresOf({ style: "Folk Rock" })).toEqual(expect.arrayContaining(["rock", "folk"]));
    expect(genresOf({ style: "Skate Punk" })).not.toContain("reggae");
  });
});

describe("filtering", () => {
  it("narrows by genre and by number of chords", () => {
    const jazz4 = filterBrowse(PROGRESSIONS, { genre: "jazz", chords: 4 });
    expect(jazz4.length).toBeGreaterThan(0);
    for (const p of jazz4) {
      expect(genresOf(p)).toContain("jazz");
      expect(chordCount(p)).toBe(4);
    }
  });

  it("counts each option with the other filters applied", () => {
    const counts = countBy(PROGRESSIONS, { genre: "blues" }, (p) => [chordCount(p)]);
    expect(counts.get(12)).toBe(filterBrowse(PROGRESSIONS, { genre: "blues", chords: 12 }).length);
  });
});

describe("popularity", () => {
  it("ranks the four-chord loop first and its rotations as top hits", () => {
    const [top] = groupProgressions(PROGRESSIONS, "popular", PROGRESSIONS);
    expect(top.id).toBe("hit");
    expect(top.items[0].name).toBe("Four Chords");
    expect(popularityOf(byName("The Lift"), PROGRESSIONS).tier).toBe("hit");
  });

  it("ranks everyday-chord loops above ones full of borrowed chords", () => {
    expect(popularityOf(byName("Bright Side"), PROGRESSIONS).tier).toBe("common");
    expect(popularityOf(byName("Chromatic Slide"), PROGRESSIONS).tier).toBe("rare");
  });

  it("reverses for rarest first and keeps every progression", () => {
    const rare = groupProgressions(PROGRESSIONS, "rare", PROGRESSIONS);
    expect(rare[0].id).toBe("rare");
    expect(rare.at(-1)!.id).toBe("hit");
    expect(rare.flatMap((g) => g.items)).toHaveLength(PROGRESSIONS.length);
  });

  it("groups by starting numeral, labelled, in scale order chord by chord", () => {
    const groups = groupProgressions(PROGRESSIONS, "roman", PROGRESSIONS);
    expect(groups.flatMap((g) => g.items)).toHaveLength(PROGRESSIONS.length);
    expect(groups[0].label).toBe("Starts on I");
    for (const g of groups) {
      expect(g.items.every((p) => `Starts on ${p.pattern.split("–")[0]}` === g.label), g.label).toBe(true);
    }
    const onI = groups[0].items.map((p) => p.pattern);
    expect(onI.indexOf("I–IV")).toBeLessThan(onI.indexOf("I–IV–V"));
    expect(groups.map((g) => g.label)).toContain("Starts on vi");
  });

  it("brings in the standards: vamps, cadences and long forms", () => {
    const patterns = PROGRESSIONS.map((p) => p.pattern);
    for (const p of ["V–I", "ii–V", "I–bVII", "i–bII–III", "I–I–I–I–I–I–I–I–IV–IV–I–I–V–IV–I–I"]) expect(patterns).toContain(p);
  });

  it("groups by feeling", () => {
    const groups = groupProgressions(PROGRESSIONS, "feeling", PROGRESSIONS);
    expect(groups.flatMap((g) => g.items)).toHaveLength(PROGRESSIONS.length);
  });
});
