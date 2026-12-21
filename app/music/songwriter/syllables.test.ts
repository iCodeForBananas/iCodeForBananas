import { describe, expect, it } from "vitest";
import { lineSyllables, wordSyllables } from "./syllables";

describe("wordSyllables", () => {
  it.each([
    ["love", 1], ["loved", 1], ["wanted", 2], ["lines", 1], ["kisses", 2], ["table", 2],
    ["going", 2], ["seeing", 2], ["piano", 3], ["radio", 3], ["nation", 2], ["guard", 1],
    ["you", 1], ["yeah", 1], ["baby", 2], ["amazing", 3], ["hallelujah", 4], ["tomorrow", 3],
    ["every", 2], ["people", 2], ["don't", 1], ["Grace", 1],
  ])("%s is %i", (word, n) => {
    expect(wordSyllables(word)).toBe(n);
  });
});

describe("lineSyllables", () => {
  it("counts the words and leaves the chords out", () => {
    expect(lineSyllables("[G]Amazing [C]grace, how [G]sweet the sound")).toBe(8);
  });
  it("ignores timing markers and cue tags", () => {
    expect(lineSyllables("@0:12 That saved a [D]wretch like me {drums}")).toBe(6);
  });
  it("is zero for a line of only chords", () => {
    expect(lineSyllables("[G] [C] [D]")).toBe(0);
  });
});
