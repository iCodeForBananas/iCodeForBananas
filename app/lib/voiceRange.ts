/**
 * The arithmetic behind the voice range tester: turning a stream of pitch
 * readings into "the note you held", a pair of extremes into a comfortable
 * range, and a comfortable range into the keys a melody sits well in.
 *
 * Notes are MIDI numbers throughout (60 is middle C, C4). A reading straight
 * from the microphone is fractional; a note someone is said to have sung is
 * rounded to the semitone.
 */

import { median } from "./pitch";

export const hzToMidi = (hz: number): number => 69 + 12 * Math.log2(hz / 440);

/** Readings closer together than this, in semitones, are one held note. */
const HOLD_SPREAD = 0.8;

/**
 * The note being held across the last few readings, or null when the voice is
 * still sliding. A slide passes through every pitch on its way down, and a
 * single stray frame can read an octave off, so an extreme only counts once
 * the voice has sat on it.
 */
export function heldPitch(recent: number[], minReadings: number): number | null {
  if (recent.length < minReadings) return null;
  const mid = median(recent);
  return recent.every((m) => Math.abs(m - mid) <= HOLD_SPREAD) ? mid : null;
}

export interface NoteRange {
  low: number;
  high: number;
}

export const rangeSpan = (r: NoteRange): number => r.high - r.low;

/**
 * The part of a range that can be sung all night. The bottom few notes of
 * anyone's range are quiet and the top few are a strain, so a song that lives
 * there is a song that gets dropped from the set. Trims about a sixth off the
 * bottom and a fifth off the top: a rule of thumb, not a measurement.
 */
export function comfortableRange(full: NoteRange): NoteRange {
  const span = rangeSpan(full);
  if (span < 10) return full;
  const low = full.low + Math.max(2, Math.round(span * 0.15));
  const high = full.high - Math.max(2, Math.round(span * 0.2));
  return { low, high };
}

export interface VoiceType {
  name: string;
  low: number;
  high: number;
}

/** The choral voice types and the range each is usually given. */
export const VOICE_TYPES: VoiceType[] = [
  { name: "Bass", low: 40, high: 64 },
  { name: "Baritone", low: 45, high: 69 },
  { name: "Tenor", low: 48, high: 72 },
  { name: "Alto", low: 53, high: 77 },
  { name: "Mezzo-soprano", low: 57, high: 81 },
  { name: "Soprano", low: 60, high: 84 },
];

/**
 * The voice type a range sits closest to, judged by where its middle falls:
 * where a voice lives says more than the one highest note it can reach.
 */
export function closestVoiceType(full: NoteRange): VoiceType {
  const center = (full.low + full.high) / 2;
  let best = VOICE_TYPES[0];
  for (const t of VOICE_TYPES) {
    if (Math.abs((t.low + t.high) / 2 - center) < Math.abs((best.low + best.high) / 2 - center)) best = t;
  }
  return best;
}

/**
 * The two shapes most melodies take around their key note. "Tonic" runs from
 * the key note up to the one an octave above (Joy to the World). "Fifth" runs
 * from the fifth below the key note to the fifth above, with the key note in
 * the middle (Happy Birthday, Amazing Grace).
 */
export type MelodyShape = "tonic" | "fifth";

const SHAPE_OFFSET: Record<MelodyShape, number> = { tonic: 0, fifth: -5 };

export type Fit = "great" | "good" | "stretch";

export interface KeyFit {
  /** 0 is C, 11 is B. */
  pitchClass: number;
  shape: MelodyShape;
  /** The octave the melody would span, for the shape that fits best. */
  melody: NoteRange;
  /** The key note inside that octave. */
  tonic: number;
  /** Semitones the melody sits away from ideal; 0 is dead centre. */
  score: number;
  fit: Fit;
}

/** Great is centred to within a semitone; good is off-centre but, in a range of an octave and a half, still inside it. */
const fitFor = (score: number): Fit => (score < 1 ? "great" : score <= 3 ? "good" : "stretch");

/**
 * Every key, best first, by how well an octave of melody sits in a
 * comfortable range. For each key the melody is tried in both shapes and in
 * every octave; what is scored is how far its middle lands from the middle of
 * the range, plus double for every semitone it pokes out of either end.
 */
export function keyFits(comfort: NoteRange): KeyFit[] {
  const center = (comfort.low + comfort.high) / 2;
  const fits: KeyFit[] = [];
  for (let pc = 0; pc < 12; pc++) {
    let best: KeyFit | null = null;
    for (const shape of ["tonic", "fifth"] as const) {
      for (let tonic = pc; tonic <= 108; tonic += 12) {
        const low = tonic + SHAPE_OFFSET[shape];
        const high = low + 12;
        const outside = Math.max(0, comfort.low - low) + Math.max(0, high - comfort.high);
        const score = Math.abs((low + high) / 2 - center) + 2 * outside;
        if (!best || score < best.score) {
          best = { pitchClass: pc, shape, melody: { low, high }, tonic, score, fit: fitFor(score) };
        }
      }
    }
    fits.push(best!);
  }
  // Stable: ties stay in pitch order.
  return fits.sort((a, b) => a.score - b.score);
}

/**
 * Notes to sing back in the pitch-matching test: spread evenly through the
 * comfortable range, then taken out of order so they cannot be sung as a
 * scale: the middle one first, because it is the easiest, then alternating
 * from the two ends inward.
 */
export function matchTargets(comfort: NoteRange, count = 5): number[] {
  const span = rangeSpan(comfort);
  const evenly = Array.from({ length: count }, (_, i) =>
    Math.round(comfort.low + (count === 1 ? span / 2 : (span * i) / (count - 1)))
  );
  const unique = [...new Set(evenly)];
  const mid = Math.floor(unique.length / 2);
  const out: number[] = [unique[mid]];
  for (let lo = 0, hi = unique.length - 1; lo <= hi; lo++, hi--) {
    for (const i of lo === hi ? [lo] : [lo, hi]) if (i !== mid) out.push(unique[i]);
  }
  return out;
}

/**
 * How far a sung note is from a target, in cents, ignoring which octave it was
 * sung in: someone who answers a note an octave down has still matched it.
 */
export function centsFromTarget(sungMidi: number, targetMidi: number): number {
  const diff = (sungMidi - targetMidi) * 100;
  return diff - 1200 * Math.round(diff / 1200);
}

export type Accuracy = "spot on" | "close" | "wandering";

/** A word for an average miss, in cents. A quarter of a semitone is hard to hear. */
export const accuracyFor = (avgAbsCents: number): Accuracy =>
  avgAbsCents <= 25 ? "spot on" : avgAbsCents <= 50 ? "close" : "wandering";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const pitchClassName = (pc: number): string => NAMES[((pc % 12) + 12) % 12];

/** "2 octaves and 3 semitones": a span the way a singer would say it. */
export function describeSpan(semitones: number): string {
  const octaves = Math.floor(semitones / 12);
  const rest = semitones % 12;
  const parts: string[] = [];
  if (octaves) parts.push(`${octaves} ${octaves === 1 ? "octave" : "octaves"}`);
  if (rest || !octaves) parts.push(`${rest} ${rest === 1 ? "semitone" : "semitones"}`);
  return parts.join(" and ");
}

/**
 * The keys that suit a voice type, best first: every key whose melody fits the
 * type's comfortable range well enough to sing all night. A progression in
 * Roman numerals has no pitch of its own; this is what puts it where a given
 * voice can sing over it.
 */
export function keysForVoice(name: string): KeyFit[] {
  const voice = VOICE_TYPES.find((v) => v.name === name);
  if (!voice) return [];
  return keyFits(comfortableRange(voice)).filter((k) => k.fit !== "stretch");
}
