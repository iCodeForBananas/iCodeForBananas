import { describe, expect, it } from "vitest";
import { parseRomanPattern, progressionKeyMode } from "./chordProgressions";
import {
  ENERGY_LEVELS,
  FEELINGS,
  PROGRESSIONS,
  PROGRESSION_GROUPS,
  feelingCounts,
  feelingsForWord,
  filterProgressions,
  groupByFeeling,
} from "./progressionCatalog";
import { MORE_PROGRESSIONS } from "./progressionCatalogMore";

describe("catalog by feeling", () => {
  it("files every progression under a known feeling with an energy and a style", () => {
    const ids = new Set<string>(FEELINGS.map((f) => f.id));
    for (const p of PROGRESSIONS) {
      expect(ids.has(p.feeling), p.name).toBe(true);
      expect(ENERGY_LEVELS, p.name).toContain(p.energy);
      expect(p.style.trim(), p.name).not.toBe("");
      expect(p.description.trim(), p.name).not.toBe("");
    }
  });

  it("gives every feeling several progressions, across energies and in both keys", () => {
    for (const f of FEELINGS) {
      const items = PROGRESSIONS.filter((p) => p.feeling === f.id);
      expect(items.length, f.label).toBeGreaterThanOrEqual(6);
      expect(new Set(items.map((p) => p.energy)).size, f.label).toBeGreaterThanOrEqual(2);
      const modes = new Set(items.map((p) => progressionKeyMode(p.pattern)));
      expect(modes, f.label).toEqual(new Set(["major", "minor"]));
    }
  });

  it("offers every energy level somewhere in both keys", () => {
    for (const mode of ["major", "minor"] as const) {
      for (const energy of ENERGY_LEVELS) {
        expect(filterProgressions(PROGRESSIONS, { mode, energy }).length, `${mode} ${energy}`).toBeGreaterThan(5);
      }
    }
  });

  it("keeps the popular shortlist", () => {
    const popular = PROGRESSIONS.filter((p) => p.popular).map((p) => p.name);
    expect(popular).toHaveLength(10);
    expect(popular).toContain("Four Chords");
  });

  it("keeps the added progressions between three and eight chords, mostly long ones", () => {
    const lengths = Object.values(MORE_PROGRESSIONS).flatMap((items) =>
      items.map((p) => parseRomanPattern(p.pattern).length)
    );
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...lengths)).toBe(8);
    expect(lengths.filter((n) => n >= 6).length).toBeGreaterThan(lengths.length / 2);
  });

  it("holds over four hundred progressions, at least fifteen per feeling", () => {
    expect(PROGRESSIONS.length).toBeGreaterThan(400);
    for (const f of FEELINGS) {
      expect(PROGRESSIONS.filter((p) => p.feelings.includes(f.id)).length, f.label).toBeGreaterThanOrEqual(15);
    }
  });

  it("lists each chord pattern and each name once", () => {
    expect(new Set(PROGRESSIONS.map((p) => p.pattern)).size).toBe(PROGRESSIONS.length);
    expect(new Set(PROGRESSIONS.map((p) => p.name)).size).toBe(PROGRESSIONS.length);
  });

  it("keeps every feeling and style a repeated pattern was filed under", () => {
    const four = PROGRESSIONS.find((p) => p.pattern === "I–V–vi–IV")!;
    expect(four.name).toBe("Four Chords");
    expect(four.feelings).toEqual(expect.arrayContaining(["happy", "hopeful", "romantic"]));
    expect(four.styles).toEqual(expect.arrayContaining(["Pop", "Pop Punk"]));
    expect(filterProgressions(PROGRESSIONS, { feeling: "romantic" })).toContain(four);
  });

  it("parses every chord to a degree inside the octave", () => {
    for (const p of PROGRESSIONS) {
      for (const c of parseRomanPattern(p.pattern)) {
        expect(c.degree, p.name).toBeGreaterThanOrEqual(0);
        expect(c.degree, p.name).toBeLessThan(12);
      }
    }
  });
});

describe("filterProgressions", () => {
  it("narrows by feeling, energy and key together", () => {
    const hits = filterProgressions(PROGRESSIONS, { feeling: "sad", energy: "high", mode: "minor" });
    // The longer list fills the gap the first one left: loud heartbreak in a major key.
    expect(filterProgressions(PROGRESSIONS, { feeling: "sad", energy: "high", mode: "major" }).length).toBeGreaterThan(0);
    expect(hits.length).toBeGreaterThan(0);
    for (const p of hits) {
      expect(p.feelings).toContain("sad");
      expect(p.energy).toBe("high");
      expect(progressionKeyMode(p.pattern)).toBe("minor");
    }
  });

  it("treats 'popular' as the shortlist across feelings", () => {
    const hits = filterProgressions(PROGRESSIONS, { feeling: "popular" });
    expect(hits.every((p) => p.popular)).toBe(true);
    expect(new Set(hits.map((p) => p.feeling)).size).toBeGreaterThan(1);
  });

  it("searches name, style, feeling and numerals, every word", () => {
    expect(filterProgressions(PROGRESSIONS, { query: "pop punk" }).every((p) => /pop punk/i.test(p.styles.join(" ") + p.description + p.name))).toBe(true);
    expect(filterProgressions(PROGRESSIONS, { query: "bachata" }).map((p) => p.name)).toContain("Bachata");
    expect(filterProgressions(PROGRESSIONS, { query: "sad" }).length).toBeGreaterThan(5);
    expect(filterProgressions(PROGRESSIONS, { query: "I–V–vi–IV" }).map((p) => p.name)).toContain("Four Chords");
    expect(filterProgressions(PROGRESSIONS, { query: "  " })).toHaveLength(PROGRESSIONS.length);
  });

  it("returns everything with an empty filter", () => {
    expect(filterProgressions(PROGRESSIONS, {})).toHaveLength(PROGRESSIONS.length);
  });
});

describe("groupByFeeling", () => {
  it("keeps the FEELINGS order, drops empty feelings and sorts low to high energy", () => {
    const groups = groupByFeeling(filterProgressions(PROGRESSIONS, { mode: "minor" }));
    const order = FEELINGS.map((f) => f.id as string);
    const ids = groups.map((g) => g.feeling.id as string);
    expect(ids).toEqual(order.filter((id) => ids.includes(id)));
    for (const g of groups) {
      expect(g.items.length).toBeGreaterThan(0);
      const ranks = g.items.map((p) => ENERGY_LEVELS.indexOf(p.energy));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it("backs PROGRESSION_GROUPS with every progression exactly once", () => {
    expect(PROGRESSION_GROUPS.flatMap((g) => g.items)).toHaveLength(PROGRESSIONS.length);
    expect(PROGRESSION_GROUPS.map((g) => g.label)).toEqual(FEELINGS.map((f) => f.label));
  });
});

describe("feelingCounts", () => {
  it("counts what each chip would show under the other filters", () => {
    const f = { mode: "major" as const, energy: "low" as const };
    const counts = feelingCounts(PROGRESSIONS, f);
    for (const feeling of FEELINGS) {
      expect(counts[feeling.id]).toBe(filterProgressions(PROGRESSIONS, { ...f, feeling: feeling.id }).length);
    }
    expect(counts.popular).toBe(filterProgressions(PROGRESSIONS, { ...f, feeling: "popular" }).length);
  });
});

describe("searching by feeling words", () => {
  it("maps everyday words to a feeling by their stem", () => {
    expect(feelingsForWord("uplifting")).toContain("hopeful");
    expect(feelingsForWord("hopefulness")).toContain("hopeful");
    expect(feelingsForWord("depression")).toContain("sad");
    expect(feelingsForWord("happiness")).toContain("happy");
    expect(feelingsForWord("mad")).toContain("angry");
    expect(feelingsForWord("energetic")).toContain("energetic");
    expect(feelingsForWord("gospel")).toContain("hopeful");
    expect(feelingsForWord("uplif")).toContain("hopeful");
    expect(feelingsForWord("xyz")).toEqual([]);
    expect(feelingsForWord("a")).toEqual([]);
  });

  it("finds a feeling's progressions from a word the list never shows", () => {
    for (const [word, feeling] of [
      ["uplifting", "hopeful"],
      ["depression", "sad"],
      ["furious", "angry"],
      ["chill", "calm"],
    ] as const) {
      const hits = filterProgressions(PROGRESSIONS, { query: word });
      const filed = filterProgressions(PROGRESSIONS, { feeling });
      expect(hits.length, word).toBeGreaterThan(0);
      for (const p of filed) expect(hits, `${word} finds ${p.name}`).toContain(p);
    }
  });

  it("still narrows with every word", () => {
    const both = filterProgressions(PROGRESSIONS, { query: "sad jazz" });
    for (const p of both) {
      expect(p.feelings).toContain("sad");
      expect(`${p.name} ${p.styles.join(" ")} ${p.description}`.toLowerCase()).toContain("jazz");
    }
  });
});
