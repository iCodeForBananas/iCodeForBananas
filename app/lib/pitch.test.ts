import { describe, expect, it } from "vitest";
import { centsOff, detectPitch, median, midiName, midiToHz, nearestString } from "./pitch";
import { DROP_D_TUNING, STANDARD_TUNING } from "./tunings";

const RATE = 48000;

/** A plucked-string-like tone: the fundamental with louder upper harmonics. */
function tone(hz: number, harmonics: number[] = [0.5, 1, 0.6, 0.3], n = 4096): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    harmonics.forEach((amp, h) => (v += amp * Math.sin((2 * Math.PI * hz * (h + 1) * i) / RATE + h)));
    out[i] = v * 0.2;
  }
  return out;
}

describe("detectPitch", () => {
  it("finds every open string of standard tuning within two cents", () => {
    for (const midi of STANDARD_TUNING.midi) {
      const hz = detectPitch(tone(midiToHz(midi)), RATE);
      expect(hz, midiName(midi)).not.toBeNull();
      expect(Math.abs(centsOff(hz!, midi)), midiName(midi)).toBeLessThan(2);
    }
  });

  it("does not jump an octave when the second harmonic is the loudest", () => {
    const hz = detectPitch(tone(midiToHz(40), [0.3, 1, 0.8, 0.5]), RATE)!;
    expect(Math.abs(centsOff(hz, 40))).toBeLessThan(3);
  });

  it("hears drop D's low string", () => {
    const hz = detectPitch(tone(midiToHz(38)), RATE)!;
    expect(Math.abs(centsOff(hz, 38))).toBeLessThan(3);
  });

  it("reads a slightly flat string as flat by the right amount", () => {
    const flat = midiToHz(45) * Math.pow(2, -20 / 1200);
    expect(centsOff(detectPitch(tone(flat), RATE)!, 45)).toBeCloseTo(-20, 0);
  });

  it("returns nothing for silence or noise", () => {
    expect(detectPitch(new Float32Array(4096), RATE)).toBeNull();
    let seed = 1;
    const noise = Float32Array.from({ length: 4096 }, () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647 - 0.5) * 0.4;
    });
    expect(detectPitch(noise, RATE)).toBeNull();
  });
});

describe("nearestString", () => {
  it("picks the string being played and how far off it is", () => {
    const sharpA = midiToHz(45) * Math.pow(2, 12 / 1200);
    const { index, cents } = nearestString(sharpA, STANDARD_TUNING.midi);
    expect(index).toBe(1);
    expect(cents).toBeCloseTo(12, 5);
  });

  it("follows the tuning", () => {
    expect(nearestString(midiToHz(38), DROP_D_TUNING.midi)).toEqual({ index: 0, cents: 0 });
    expect(nearestString(midiToHz(38), STANDARD_TUNING.midi).cents).toBeCloseTo(-200, 5);
  });
});

describe("helpers", () => {
  it("names notes and takes the middle reading", () => {
    expect(midiName(40)).toBe("E2");
    expect(midiName(64)).toBe("E4");
    expect(median([110, 109.8, 220, 110.1, 110.2])).toBe(110.1);
  });
});
