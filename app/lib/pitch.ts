/**
 * Pitch detection for the tuner: the YIN algorithm (de Cheveigné & Kawahara,
 * 2002) over one buffer of samples. YIN is used rather than an FFT peak
 * because a low guitar string's fundamental is often weaker than its second
 * harmonic, and a tuner that jumps an octave is worse than none.
 */

const MIN_HZ = 55;
const MAX_HZ = 1200;
/** How far the normalized difference must dip before a period counts. */
const THRESHOLD = 0.12;
/** Quieter than this is a room, not a string. */
const SILENCE_RMS = 0.008;

/** The fundamental frequency in the buffer, or null when there is no clear pitch. */
export function detectPitch(buffer: Float32Array, sampleRate: number): number | null {
  const n = buffer.length;
  let energy = 0;
  for (let i = 0; i < n; i++) energy += buffer[i] * buffer[i];
  if (Math.sqrt(energy / n) < SILENCE_RMS) return null;

  const half = Math.floor(n / 2);
  const minTau = Math.max(2, Math.floor(sampleRate / MAX_HZ));
  const maxTau = Math.min(half - 1, Math.ceil(sampleRate / MIN_HZ));
  if (maxTau <= minTau) return null;

  // Cumulative-mean-normalized difference: d'(tau) dips toward 0 at the period.
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    let diff = 0;
    for (let i = 0; i < half; i++) {
      const d = buffer[i] - buffer[i + tau];
      diff += d * d;
    }
    running += diff;
    cmnd[tau] = running === 0 ? 1 : (diff * tau) / running;
  }

  // The first dip under the threshold, followed down to its minimum.
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (cmnd[t] < THRESHOLD) {
      while (t + 1 <= maxTau && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau === -1) return null;

  // Parabolic interpolation between samples: the period is rarely a whole one.
  const a = cmnd[tau - 1] ?? cmnd[tau];
  const b = cmnd[tau];
  const c = cmnd[tau + 1] ?? cmnd[tau];
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : (a - c) / (2 * denom);
  return sampleRate / (tau + shift);
}

export const midiToHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/** How far a frequency is from a target note, in cents: negative is flat. */
export const centsOff = (hz: number, targetMidi: number): number => 1200 * Math.log2(hz / midiToHz(targetMidi));

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** "E2", "A#3": the note a MIDI number names. */
export const midiName = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

/** The string of a tuning a frequency is closest to, and how far off it is. */
export function nearestString(hz: number, tuningMidi: number[]): { index: number; cents: number } {
  let best = { index: 0, cents: centsOff(hz, tuningMidi[0]) };
  for (let i = 1; i < tuningMidi.length; i++) {
    const cents = centsOff(hz, tuningMidi[i]);
    if (Math.abs(cents) < Math.abs(best.cents)) best = { index: i, cents };
  }
  return best;
}

/** The middle of the last few readings: one stray frame should not swing the needle. */
export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
