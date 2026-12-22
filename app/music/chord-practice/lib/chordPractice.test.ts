import { describe, expect, it } from "vitest";
import { ALL_TYPES, buildPool, chordName, chordNotes, DEFAULT_TYPES, fretsKey, makeQuestion, makeSession, ROOTS, ROUNDS } from "./chordPractice";

/** A seeded random source, so a session is the same every run. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};


describe("chordName", () => {
  it("writes chords the way a chart does", () => {
    expect(chordName("C", "Major")).toBe("C");
    expect(chordName("A", "Minor")).toBe("Am");
    expect(chordName("G", "7")).toBe("G7");
    expect(chordName("F", "Maj7")).toBe("Fmaj7");
    expect(chordName("D", "Sus4")).toBe("Dsus4");
    expect(chordName("E", "mMaj7")).toBe("Em(maj7)");
  });
});

describe("buildPool", () => {
  it("keeps every finger at or below the chosen fret", () => {
    for (const range of [3, 5, 7, 12]) {
      const pool = buildPool(range);
      expect(pool.length).toBeGreaterThan(0);
      for (const c of pool) expect(Math.max(...c.shape.frets)).toBeLessThanOrEqual(range);
    }
  });

  it("holds the open chords in the first three frets, and not the ones that reach further", () => {
    const names = new Set(buildPool(3, ROOTS, DEFAULT_TYPES).map((c) => c.name));
    for (const name of ["C", "D", "Dm", "E", "Em", "G", "A", "Am", "F", "G7", "Cmaj7", "Dsus4", "Cadd9"]) expect(names).toContain(name);
    // Cm and Bm only exist as barres from the 3rd/2nd fret up to the 5th/4th.
    expect(names).not.toContain("Cm");
    expect(names).not.toContain("Bm");
    expect(buildPool(5, ROOTS, DEFAULT_TYPES).map((c) => c.name)).toContain("Bm");
  });

  it("grows as the range widens", () => {
    const sizes = [3, 5, 7, 12].map((r) => buildPool(r, ROOTS, DEFAULT_TYPES).length);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    expect(sizes[0]).toBeLessThan(sizes[1]);
  });

  it("only holds the chosen roots and types", () => {
    const pool = buildPool(5, ["G", "A"], ["Major", "Minor"]);
    expect(new Set(pool.map((c) => c.type))).toEqual(new Set(["Major", "Minor"]));
    expect(new Set(pool.map((c) => c.root))).toEqual(new Set(["G", "A"]));
    expect(buildPool(5, ROOTS, [])).toEqual([]);
    expect(buildPool(5, [], ALL_TYPES)).toEqual([]);
  });

  it("holds each name and grip once", () => {
    const pool = buildPool(12);
    expect(new Set(pool.map((c) => c.id)).size).toBe(pool.length);
  });
});

describe("makeQuestion", () => {
  const pool = buildPool(5);

  it("offers four choices, exactly one of them right", () => {
    for (const chord of pool) {
      for (const kind of ["name-it", "find-it", "notes-it"] as const) {
        const q = makeQuestion(chord, kind, pool, seeded(chord.id.length));
        expect(q.options).toHaveLength(4);
        expect(q.options[q.answer]).toBe(chord);
        const others = q.options.filter((_, i) => i !== q.answer);
        if (kind === "name-it") {
          // No wrong name may also be a name for the grip shown.
          const gripNames = pool.filter((c) => fretsKey(c.shape) === fretsKey(chord.shape)).map((c) => c.name);
          for (const o of others) expect(gripNames).not.toContain(o.name);
          expect(new Set(q.options.map((o) => o.name)).size).toBe(4);
        } else if (kind === "notes-it") {
          // Four different sets of notes, however they're ordered.
          expect(new Set(q.options.map((o) => chordNotes(o).split(" ").sort().join(" "))).size).toBe(4);
        } else {
          // No wrong grip may also be a way to play the chord asked for.
          const grips = pool.filter((c) => c.name === chord.name).map((c) => fretsKey(c.shape));
          for (const o of others) expect(grips).not.toContain(fretsKey(o.shape));
          expect(new Set(q.options.map((o) => fretsKey(o.shape))).size).toBe(4);
        }
      }
    }
  });
});

describe("makeSession", () => {
  it("is twenty rounds", () => {
    expect(makeSession(buildPool(3, ROOTS, DEFAULT_TYPES), seeded(1))).toHaveLength(ROUNDS);
  });

  it("covers the pool before repeating, and never asks the same chord twice in a row", () => {
    const pool = buildPool(3, ROOTS, ["Major", "Minor"]);
    expect(pool.length).toBeLessThan(ROUNDS);
    const session = makeSession(pool, seeded(7));
    expect(new Set(session.slice(0, pool.length).map((q) => q.chord.id)).size).toBe(pool.length);
    for (let i = 1; i < session.length; i++) expect(session[i].chord.id).not.toBe(session[i - 1].chord.id);
  });

  it("still offers four choices when only one chord is picked", () => {
    const pool = buildPool(3, ["G"], ["Major"]);
    const session = makeSession(pool, seeded(3), ROUNDS, buildPool(3));
    for (const q of session) {
      expect(q.chord.name).toBe("G");
      expect(q.options).toHaveLength(4);
      expect(q.options[q.answer]).toBe(q.chord);
    }
  });

  it("is empty for an empty pool", () => {
    expect(makeSession([], seeded(1))).toEqual([]);
  });
});

describe("chordNotes", () => {
  it("spells a chord root first", () => {
    expect(chordNotes({ root: "C", type: "Major" })).toBe("C E G");
    expect(chordNotes({ root: "G", type: "Major" })).toBe("G B D");
    expect(chordNotes({ root: "A", type: "Minor" })).toBe("A C E");
    expect(chordNotes({ root: "D", type: "7" })).toBe("D F# A C");
    expect(chordNotes({ root: "C", type: "Add9" })).toBe("C E G D");
    expect(chordNotes({ root: "B", type: "m7" })).toBe("B D F# A");
  });
});
