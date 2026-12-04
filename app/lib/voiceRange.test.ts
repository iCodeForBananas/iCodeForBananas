import { describe, expect, it } from "vitest";
import {
  accuracyFor,
  centsFromTarget,
  closestVoiceType,
  comfortableRange,
  describeSpan,
  heldPitch,
  hzToMidi,
  keyFits,
  matchTargets,
  pitchClassName,
  keysForVoice,
} from "./voiceRange";

describe("hzToMidi", () => {
  it("puts A440 at 69 and middle C at 60", () => {
    expect(hzToMidi(440)).toBeCloseTo(69);
    expect(hzToMidi(261.626)).toBeCloseTo(60, 3);
  });
});

describe("heldPitch", () => {
  it("is the middle of readings that sit on one note", () => {
    expect(heldPitch([45.1, 44.9, 45.0, 45.2, 44.8], 5)).toBeCloseTo(45);
  });

  it("is null while the voice is still sliding", () => {
    expect(heldPitch([50, 49, 48, 47, 46], 5)).toBeNull();
  });

  it("is null when one frame reads an octave off", () => {
    expect(heldPitch([45, 45, 33, 45, 45], 5)).toBeNull();
  });

  it("is null until there are enough readings", () => {
    expect(heldPitch([45, 45], 5)).toBeNull();
  });
});

describe("comfortableRange", () => {
  it("trims more off the top than the bottom", () => {
    // E2 to G4.
    expect(comfortableRange({ low: 40, high: 67 })).toEqual({ low: 44, high: 62 });
  });

  it("leaves a narrow range alone", () => {
    expect(comfortableRange({ low: 50, high: 58 })).toEqual({ low: 50, high: 58 });
  });

  it("always trims at least two semitones from each end of a wide enough range", () => {
    expect(comfortableRange({ low: 50, high: 60 })).toEqual({ low: 52, high: 58 });
  });
});

describe("closestVoiceType", () => {
  it("names a range by where its middle sits", () => {
    expect(closestVoiceType({ low: 40, high: 64 }).name).toBe("Bass");
    expect(closestVoiceType({ low: 43, high: 69 }).name).toBe("Baritone");
    expect(closestVoiceType({ low: 48, high: 72 }).name).toBe("Tenor");
    expect(closestVoiceType({ low: 55, high: 76 }).name).toBe("Alto");
    expect(closestVoiceType({ low: 60, high: 86 }).name).toBe("Soprano");
  });
});

describe("keyFits", () => {
  const comfort = { low: 44, high: 62 }; // G#2 to D4, centred on F3

  it("ranks every key once, best first", () => {
    const fits = keyFits(comfort);
    expect(fits.map((f) => f.pitchClass).sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (let i = 1; i < fits.length; i++) expect(fits[i].score).toBeGreaterThanOrEqual(fits[i - 1].score);
  });

  it("puts first the keys whose melody octave is centred in the range", () => {
    const [first, second] = keyFits(comfort);
    // B2 to B3 is centred on F3: B with the melody on the key note, E with it around the key note.
    expect(first.score).toBe(0);
    expect(second.score).toBe(0);
    expect([pitchClassName(first.pitchClass), pitchClassName(second.pitchClass)]).toEqual(["E", "B"]);
    expect(first).toMatchObject({ shape: "fifth", melody: { low: 47, high: 59 }, tonic: 52, fit: "great" });
    expect(second).toMatchObject({ shape: "tonic", melody: { low: 47, high: 59 }, tonic: 47, fit: "great" });
  });

  it("keeps the key note inside the melody it describes", () => {
    for (const f of keyFits(comfort)) {
      expect(f.tonic).toBeGreaterThanOrEqual(f.melody.low);
      expect(f.tonic).toBeLessThanOrEqual(f.melody.high);
      expect(f.tonic % 12).toBe(f.pitchClass);
      expect(f.melody.high - f.melody.low).toBe(12);
    }
  });

  it("moves with the voice: a range a fourth higher favours keys a fourth higher", () => {
    const up = keyFits({ low: 49, high: 67 });
    expect(up.slice(0, 2).map((f) => pitchClassName(f.pitchClass))).toEqual(["E", "A"]);
  });

  it("calls a key a semitone off-centre good, not great", () => {
    const fits = keyFits(comfort);
    expect(fits.filter((f) => f.fit === "great")).toHaveLength(2);
    expect(fits[2]).toMatchObject({ score: 1, fit: "good" });
  });

  it("charges a melody for leaving a range too narrow to hold it", () => {
    const fits = keyFits({ low: 50, high: 58 });
    expect(fits[0].score).toBeGreaterThan(3);
    expect(fits[0].fit).toBe("stretch");
  });
});

describe("matchTargets", () => {
  it("covers the range end to end, starting from the middle", () => {
    const targets = matchTargets({ low: 44, high: 62 });
    expect(targets).toHaveLength(5);
    expect(targets[0]).toBe(53);
    expect([...targets].sort((a, b) => a - b)).toEqual([44, 49, 53, 58, 62]);
  });

  it("does not ask for the same note twice in a tiny range", () => {
    const targets = matchTargets({ low: 50, high: 52 });
    expect(new Set(targets).size).toBe(targets.length);
    expect(Math.min(...targets)).toBe(50);
    expect(Math.max(...targets)).toBe(52);
  });
});

describe("centsFromTarget", () => {
  it("is negative when flat and positive when sharp", () => {
    expect(centsFromTarget(59.8, 60)).toBeCloseTo(-20);
    expect(centsFromTarget(60.3, 60)).toBeCloseTo(30);
  });

  it("ignores the octave the note was sung in", () => {
    expect(centsFromTarget(48.1, 60)).toBeCloseTo(10);
    expect(centsFromTarget(71.9, 60)).toBeCloseTo(-10);
  });
});

describe("accuracyFor", () => {
  it("grades an average miss", () => {
    expect(accuracyFor(12)).toBe("spot on");
    expect(accuracyFor(40)).toBe("close");
    expect(accuracyFor(80)).toBe("wandering");
  });
});

describe("describeSpan", () => {
  it("says a span in octaves and semitones", () => {
    expect(describeSpan(27)).toBe("2 octaves and 3 semitones");
    expect(describeSpan(12)).toBe("1 octave");
    expect(describeSpan(13)).toBe("1 octave and 1 semitone");
    expect(describeSpan(7)).toBe("7 semitones");
  });
});

describe("keysForVoice", () => {
  it("lists the keys that sit in a voice type's comfortable range, best first", () => {
    const keys = keysForVoice("Baritone");
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((k) => k.fit !== "stretch")).toBe(true);
    expect(keys[0].score).toBeLessThanOrEqual(keys[keys.length - 1].score);
  });

  it("puts lower voices in lower keys", () => {
    const melodyMid = (name: string) => {
      const k = keysForVoice(name)[0];
      return (k.melody.low + k.melody.high) / 2;
    };
    expect(melodyMid("Baritone")).toBeLessThan(melodyMid("Soprano"));
  });

  it("knows nothing of an unknown voice", () => {
    expect(keysForVoice("Countertenor")).toEqual([]);
  });
});
