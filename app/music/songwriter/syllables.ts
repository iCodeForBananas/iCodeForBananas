import { stripTimeMarker } from "./timing";

/**
 * Sung words that the spelling rules below get wrong, or that are usually
 * sung shorter than they're spelled ("every" is "ev-ry").
 */
const EXCEPTIONS: Record<string, number> = {
  area: 3,
  being: 2,
  business: 2,
  chocolate: 2,
  different: 2,
  every: 2,
  everybody: 4,
  everyone: 3,
  everything: 3,
  evening: 2,
  family: 3,
  idea: 3,
  ideas: 3,
  people: 2,
  poem: 2,
  quiet: 2,
  real: 1,
  science: 2,
  whale: 1,
  while: 1,
  smile: 1,
  mile: 1,
  style: 1,
};

/** Vowel pairs that are two beats, not one: pi-a-no, ra-di-o, vi-o-lin. */
const SPLIT = /i[ao]|ua|uo/g;
/** ...except where English runs them together: na-tion, spe-cial, guard. */
const JOINED = /[tcs]i[ao]|gua|qua|qui/g;

/** How many syllables one word is sung in. A best guess from its spelling. */
export function wordSyllables(raw: string): number {
  let w = raw.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (EXCEPTIONS[w] !== undefined) return EXCEPTIONS[w];
  // Going, being, saying: the "ing" is a beat of its own after a vowel.
  if (/[aeiouy]ing$/.test(w) && w.length > 4) return wordSyllables(w.slice(0, -3)) + 1;
  if (w.endsWith("s") && EXCEPTIONS[w.slice(0, -1)] !== undefined) return EXCEPTIONS[w.slice(0, -1)];
  // Silent endings: lov(ed), lin(es), lov(e). Not want-ed, kiss-es, ta-ble.
  if (/[^aeioutd]ed$/.test(w) && w.length > 3) w = w.slice(0, -2);
  else if (/[^aeiouscxzghy]es$/.test(w) && w.length > 3) w = w.slice(0, -2);
  else if (/[^aeiou]e$/.test(w) && !/[^aeiou]le$/.test(w) && w.length > 2) w = w.slice(0, -1);
  // A leading y before a vowel is a consonant: you, yes, yeah.
  w = w.replace(/^y(?=[aeiou])/, "");
  let n = (w.match(/[aeiouy]+/g) ?? []).length;
  n += (w.match(SPLIT) ?? []).length - (w.match(JOINED) ?? []).length;
  return Math.max(1, n);
}

/**
 * The syllables sung in one line of a song: chords, cue tags and timing
 * markers left out, only the words counted.
 */
export function lineSyllables(line: string): number {
  const words = stripTimeMarker(line)
    .replace(/\[[^\]]*\]|\{[^}]*\}/g, "")
    .split(/[^A-Za-z']+/)
    .filter((w) => /[A-Za-z]/.test(w));
  return words.reduce((sum, w) => sum + wordSyllables(w), 0);
}
