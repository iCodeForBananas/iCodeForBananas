import { describe, expect, it } from "vitest";
import { ALL_WORDS, GRADES, SPELLING_SKILLS } from "./spellingSkills";
import { blankPositions, buildSpellingProblem } from "./spellingGenerator";

// Deterministic random source.
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe("spelling skills", () => {
  it("have unique keys and lowercase words", () => {
    expect(new Set(SPELLING_SKILLS.map((s) => s.key)).size).toBe(SPELLING_SKILLS.length);
    for (const s of SPELLING_SKILLS) {
      for (const w of s.words) expect(w, `${s.key}: ${w}`).toMatch(/^[a-z]{2,}$/);
      expect(new Set(s.words).size, s.key).toBe(s.words.length);
      expect(GRADES.some((g) => g.id === s.subject)).toBe(true);
    }
  });

  it("start on two-letter words", () => {
    expect(SPELLING_SKILLS[0].words.every((w) => w.length === 2)).toBe(true);
  });

  it("put every word's focus letters where the skill says", () => {
    for (const s of SPELLING_SKILLS) {
      if (!s.focus) continue;
      for (const w of s.words) expect(s.focus.test(w), `${s.key}: ${w}`).toBe(true);
    }
  });

  it("get longer from grade to grade", () => {
    const avg = (grade: string) => {
      const words = SPELLING_SKILLS.filter((s) => s.subject === grade).flatMap((s) => s.words);
      return words.reduce((n, w) => n + w.length, 0) / words.length;
    };
    expect(avg("k")).toBeLessThan(avg("g1"));
    expect(avg("g1")).toBeLessThan(avg("g2"));
    expect(avg("g2")).toBeLessThan(avg("g3"));
  });
});

describe("buildSpellingProblem", () => {
  it("blanks a letter inside the focus", () => {
    expect(blankPositions("rain", /ai/)).toEqual([1, 2]);
    expect(blankPositions("cat")).toEqual([0, 1, 2]);
  });

  it("offers four different letters with exactly one that spells a word", () => {
    const rng = seeded(7);
    for (const skill of SPELLING_SKILLS) {
      for (let i = 0; i < 60; i++) {
        const p = buildSpellingProblem(skill, rng);
        expect(p.options).toHaveLength(4);
        expect(new Set(p.options).size).toBe(4);
        expect(p.options).toContain(p.answer);
        expect(p.answer).toBe(p.word[p.start]);
        const spells = p.options.filter((o) => ALL_WORDS.has(p.word.slice(0, p.start) + o + p.word.slice(p.start + 1)));
        expect(spells, `${p.word} @${p.start}: ${p.options}`).toEqual([p.answer]);
      }
    }
  });

  it("avoids recently asked words while others remain", () => {
    const skill = SPELLING_SKILLS[0];
    const avoid = skill.words.slice(1);
    expect(buildSpellingProblem(skill, seeded(1), avoid).word).toBe(skill.words[0]);
  });
});
