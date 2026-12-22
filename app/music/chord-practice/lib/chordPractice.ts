// Chord Practice: a 20-question quiz on the chords that live inside the first N
// frets of the neck. Everything here is a pure function of its arguments (the
// random source included), so the pool and the questions can be tested.

import type { ChordShape } from "@/app/lib/chordShapes";
import { getNeckVoicings, TYPE_GROUPS } from "@/app/lib/chordVoicings";

/** The fret ranges a session can be set to: "everything up to fret N". */
export const FRET_RANGES = [3, 5, 7, 12] as const;
export type FretRange = (typeof FRET_RANGES)[number];

export const ROUNDS = 20;

/** One root per pitch, as the Chord Chart's root picker spells them. */
export const ROOTS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** Every chord type there is a shape for, in the Chord Chart's rows. */
export const TYPE_ROWS = TYPE_GROUPS;
export const ALL_TYPES: string[] = TYPE_ROWS.flatMap((g) => [...g.types]);

/** What a new player starts with: the chords songs are mostly made of. */
export const DEFAULT_TYPES = ["Major", "Minor", "Maj7", "7", "m7", "Sus2", "Sus4", "Add9"];

/** How a chord is written over a lyric: C, Am, C7, Cmaj7, Csus4. */
const SUFFIX: Record<string, string> = {
  Major: "",
  Minor: "m",
  Maj7: "maj7",
  mMaj7: "m(maj7)",
  Maj9: "maj9",
  Maj13: "maj13",
  Sus2: "sus2",
  Sus4: "sus4",
  Add9: "add9",
};
export const chordName = (root: string, type: string) => `${root}${SUFFIX[type] ?? type}`;

/**
 * Each type's notes as semitones above the root, in the order they're spelled
 * out: root, third, fifth, then the colour notes. A 9 is written as 2, a 13 as
 * 9: the note is what counts, not the octave.
 */
const FORMULA: Record<string, number[]> = {
  Major: [0, 4, 7],
  Minor: [0, 3, 7],
  Maj7: [0, 4, 7, 11],
  "7": [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  mMaj7: [0, 3, 7, 11],
  Sus2: [0, 2, 7],
  Sus4: [0, 5, 7],
  Add9: [0, 4, 7, 2],
  "6": [0, 4, 7, 9],
  "9": [0, 4, 7, 10, 2],
  Maj9: [0, 4, 7, 11, 2],
  "13": [0, 4, 7, 10, 2, 9],
  Maj13: [0, 4, 7, 11, 2, 9],
  m6: [0, 3, 7, 9],
  m9: [0, 3, 7, 10, 2],
  m11: [0, 3, 7, 10, 2, 5],
};

/** The notes in a chord, root first, spelled as the roots are: "C E G", "A C E G". */
export const chordNotes = (chord: { root: string; type: string }): string => {
  const root = ROOTS.indexOf(chord.root);
  return (FORMULA[chord.type] ?? [0]).map((s) => ROOTS[(root + s) % 12]).join(" ");
};

/** Which Chord Chart row a type sits in: "Triads", "7th Chords", ... */
export const rowOf = (type: string) => TYPE_ROWS.find((g) => (g.types as readonly string[]).includes(type))?.label ?? "";

export interface PracticeChord {
  /** Name and grip together: the same chord can be played more than one way. */
  id: string;
  name: string;
  root: string;
  type: string;
  /** How the grip is known: "Open / Standard", "E-Shape Barre", ... */
  label: string;
  shape: ChordShape;
  /** The highest fret the grip asks for. */
  highestFret: number;
}

export const fretsKey = (shape: ChordShape) => shape.frets.join(",");

const highestFret = (shape: ChordShape) => Math.max(0, ...shape.frets);

/**
 * Every grip of the chosen roots and types whose fingers all stay at or below
 * `maxFret`. Open strings count as inside any range.
 */
export const buildPool = (maxFret: number, roots: readonly string[] = ROOTS, types: readonly string[] = ALL_TYPES): PracticeChord[] => {
  const pool: PracticeChord[] = [];
  const seen = new Set<string>();
  for (const type of ALL_TYPES) {
    if (!types.includes(type)) continue;
    for (const root of ROOTS) {
      if (!roots.includes(root)) continue;
      const name = chordName(root, type);
      for (const v of getNeckVoicings(root, type)) {
        const top = highestFret(v.shape);
        // A shape with nothing sounded, or one that reaches past the range, is out.
        if (top > maxFret || v.shape.frets.every((f) => f < 0)) continue;
        const id = `${name}@${fretsKey(v.shape)}`;
        if (seen.has(id)) continue;
        seen.add(id);
        pool.push({ id, name, root, type, label: v.label, shape: v.shape, highestFret: top });
      }
    }
  }
  return pool;
};

export type QuestionKind = "name-it" | "find-it" | "notes-it";
export const QUESTION_KINDS: readonly QuestionKind[] = ["name-it", "find-it", "notes-it"];

export interface Question {
  kind: QuestionKind;
  chord: PracticeChord;
  /** name-it: chord names to choose from. find-it: grips. notes-it: the notes in each. */
  options: PracticeChord[];
  /** Index into options of the right answer. */
  answer: number;
}

type Rng = () => number;

const shuffle = <T>(items: T[], rng: Rng): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Nearby wrong answers teach more than random ones: same root or same quality first. */
const closeness = (a: PracticeChord, b: PracticeChord) => (a.root === b.root ? 2 : 0) + (a.type === b.type ? 1 : 0);

const pickDistractors = (target: PracticeChord, candidates: PracticeChord[], count: number, rng: Rng, chosen: Set<string>): PracticeChord[] => {
  // Chords the player picked to practise come first; the rest of the range only fills in.
  const score = (c: PracticeChord) => (chosen.has(c.id) ? 4 : 0) + closeness(target, c);
  const ranked = shuffle(candidates, rng).sort((a, b) => score(b) - score(a));
  // Half the slots go to close calls, the rest to anything, so it doesn't turn into "spot the odd root".
  const close = ranked.slice(0, Math.ceil(count / 2));
  const rest = shuffle(ranked.slice(close.length), rng).slice(0, count - close.length);
  return [...close, ...rest];
};

const OPTION_COUNT = 4;

/**
 * `pool` is what wrong answers may be drawn from: every chord in the range, so
 * a session on one chord still has four choices. `chosen` is what the player
 * picked, which wrong answers are drawn from first.
 */
export const makeQuestion = (
  chord: PracticeChord,
  kind: QuestionKind,
  pool: PracticeChord[],
  rng: Rng,
  chosen: Set<string> = new Set(pool.map((c) => c.id)),
): Question => {
  // Names that this exact grip also answers to (one shape can be two chords):
  // none of them may be offered as a wrong answer.
  const sameGrip = new Set(pool.filter((c) => fretsKey(c.shape) === fretsKey(chord.shape)).map((c) => c.name));
  // Grips this chord name can be played with: none may be offered as a wrong grip.
  const sameName = new Set(pool.filter((c) => c.name === chord.name).map((c) => fretsKey(c.shape)));

  const candidates: PracticeChord[] = [];
  const used = new Set<string>();
  // Note sets: two chords with the same notes (C6 and Am7) can't both be offered.
  const notes = (c: PracticeChord) => [...chordNotes(c).split(" ")].sort().join(" ");
  if (kind === "notes-it") used.add(notes(chord));
  for (const c of pool) {
    if (kind === "notes-it") {
      if (used.has(notes(c))) continue;
      used.add(notes(c));
    } else if (kind === "name-it") {
      if (sameGrip.has(c.name) || used.has(c.name)) continue;
      used.add(c.name);
    } else {
      const key = fretsKey(c.shape);
      if (sameName.has(key) || sameGrip.has(c.name) || used.has(key)) continue;
      used.add(key);
    }
    candidates.push(c);
  }

  const options = shuffle([chord, ...pickDistractors(chord, candidates, OPTION_COUNT - 1, rng, chosen)], rng);
  return { kind, chord, options, answer: options.indexOf(chord) };
};

/**
 * A session's questions: every chord in the pool comes up before any repeats,
 * and no chord comes up twice in a row. Wrong answers come from `range`, every
 * chord within the frets, when the pool alone is too small to fill four choices.
 */
export const makeSession = (pool: PracticeChord[], rng: Rng = Math.random, rounds = ROUNDS, range: PracticeChord[] = pool): Question[] => {
  if (pool.length === 0) return [];
  const chosen = new Set(pool.map((c) => c.id));
  const choices = [...pool, ...range.filter((c) => !chosen.has(c.id))];
  const order: PracticeChord[] = [];
  while (order.length < rounds) {
    let deck = shuffle(pool, rng);
    const prev = order[order.length - 1];
    if (prev && deck.length > 1 && deck[0].id === prev.id) deck = [...deck.slice(1), deck[0]];
    order.push(...deck);
  }
  return order
    .slice(0, rounds)
    .map((chord) => makeQuestion(chord, QUESTION_KINDS[Math.min(QUESTION_KINDS.length - 1, Math.floor(rng() * QUESTION_KINDS.length))], choices, rng, chosen));
};
