// One Space Spelling question: a word with a letter missing, and four letters
// to choose from. Pure, with the random source passed in, so tests can pin it.
//
// The blank is a span (`start`, `length`) rather than a single index so a
// later two-letter mode only has to choose longer spans and pair up options.

import { ALL_WORDS, type SpellingSkill } from "./spellingSkills";

export interface SpellingProblem {
  id: string;
  word: string;
  start: number; // index of the first missing letter
  length: number; // letters missing; 1 for now
  answer: string;
  options: string[];
  signature: string; // the word, so it doesn't come straight back
}

const VOWELS = "aeiou";
const CONSONANTS = "bcdfghjklmnpqrstvwxyz";

// Letters a young speller mixes up with each other, tried first as wrong
// answers so a choice is a real decision and not a giveaway.
const CONFUSABLE: Record<string, string> = {
  b: "dpv",
  d: "bpt",
  p: "bqd",
  q: "pg",
  m: "nw",
  n: "mh",
  f: "vt",
  v: "fw",
  g: "jkq",
  j: "gy",
  c: "ks",
  k: "cg",
  s: "cz",
  z: "s",
  t: "df",
  r: "lw",
  l: "ri",
  w: "vy",
  h: "nk",
  y: "iw",
  x: "ks",
};

const isVowel = (ch: string) => VOWELS.includes(ch);

// Positions the blank may land on: inside the skill's focus if it has one.
export function blankPositions(word: string, focus?: RegExp): number[] {
  if (focus) {
    const m = focus.exec(word);
    if (m) {
      // A focus with alternatives may match an empty group; m[0] is what matched.
      return Array.from({ length: m[0].length }, (_, i) => m.index + i);
    }
  }
  return Array.from({ length: word.length }, (_, i) => i);
}

// Whether putting `letter` in the blank spells some other word in the game:
// such a letter would also be a right answer, so it can't be offered.
function makesOtherWord(word: string, start: number, letter: string): boolean {
  const candidate = word.slice(0, start) + letter + word.slice(start + 1);
  return candidate !== word && ALL_WORDS.has(candidate);
}

export function pickOptions(word: string, start: number, rng: () => number): string[] {
  const answer = word[start];
  const ok = (ch: string, taken: string[]) => ch !== answer && !taken.includes(ch) && !makesOtherWord(word, start, ch);
  const shuffled = (s: string) => [...s].sort(() => rng() - 0.5);
  const sameKind = isVowel(answer) ? VOWELS + "y" : CONSONANTS;
  const wrong: string[] = [];
  for (const pool of [shuffled(CONFUSABLE[answer] ?? ""), shuffled(sameKind), shuffled(VOWELS + CONSONANTS)]) {
    for (const ch of pool) {
      if (wrong.length === 3) break;
      if (ok(ch, wrong)) wrong.push(ch);
    }
  }
  const options = [answer, ...wrong];
  // Fisher-Yates, so the right answer lands on any tile.
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

let nextId = 0;

export function buildSpellingProblem(
  skill: SpellingSkill,
  rng: () => number = Math.random,
  avoid: readonly string[] = [],
): SpellingProblem {
  const fresh = skill.words.filter((w) => !avoid.includes(w));
  const pool = fresh.length > 0 ? fresh : skill.words;
  const word = pool[Math.floor(rng() * pool.length)];
  const positions = blankPositions(word, skill.focus);
  const start = positions[Math.floor(rng() * positions.length)];
  return {
    id: `sp-${nextId++}`,
    word,
    start,
    length: 1,
    answer: word[start],
    options: pickOptions(word, start, rng),
    signature: word,
  };
}
