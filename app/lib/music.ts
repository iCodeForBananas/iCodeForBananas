export const allNotes = ["A", "A#", "B", "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#"];
export const defaultTuning = ["E", "A", "D", "G", "B", "E"];

export const generateChordsAndScales = () => {
  const chords: Record<string, string[]> = {};
  const scales: Record<string, string[]> = {};
  allNotes.forEach((root, i) => {
    chords[`${root} Major`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12]];
    chords[`${root} Minor`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 7) % 12]];
    chords[`${root}7`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12], allNotes[(i + 10) % 12]];
    chords[`${root} maj7`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12], allNotes[(i + 11) % 12]];
    chords[`${root}m7`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 7) % 12], allNotes[(i + 10) % 12]];
    chords[`${root}9`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
    ];
    chords[`${root}13`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 9) % 12],
    ];
    chords[`${root} maj9`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 11) % 12],
      allNotes[(i + 2) % 12],
    ];
    chords[`${root} maj13`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 11) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 9) % 12],
    ];
    chords[`${root}m9`] = [
      root,
      allNotes[(i + 3) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
    ];
    chords[`${root} dim`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 6) % 12]];
    chords[`${root} aug`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 8) % 12]];
    chords[`${root} sus2`] = [root, allNotes[(i + 2) % 12], allNotes[(i + 7) % 12]];
    chords[`${root} sus4`] = [root, allNotes[(i + 5) % 12], allNotes[(i + 7) % 12]];
    chords[`${root}m7b5`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 6) % 12], allNotes[(i + 10) % 12]];
    chords[`${root} add9`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12], allNotes[(i + 2) % 12]];

    // 6th chords
    chords[`${root}6`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12], allNotes[(i + 9) % 12]];
    chords[`${root}m6`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 7) % 12], allNotes[(i + 9) % 12]];
    chords[`${root}6/9`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 9) % 12],
      allNotes[(i + 2) % 12],
    ];

    // Fully diminished 7th
    chords[`${root} dim7`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 6) % 12], allNotes[(i + 9) % 12]];

    // Suspended with 7th
    chords[`${root}7sus4`] = [root, allNotes[(i + 5) % 12], allNotes[(i + 7) % 12], allNotes[(i + 10) % 12]];
    chords[`${root}7sus2`] = [root, allNotes[(i + 2) % 12], allNotes[(i + 7) % 12], allNotes[(i + 10) % 12]];

    // 11th chords
    chords[`${root}11`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 5) % 12],
    ];
    chords[`${root}m11`] = [
      root,
      allNotes[(i + 3) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 5) % 12],
    ];
    chords[`${root} maj11`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 11) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 5) % 12],
    ];

    // 13th chords (minor)
    chords[`${root}m13`] = [
      root,
      allNotes[(i + 3) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 2) % 12],
      allNotes[(i + 5) % 12],
      allNotes[(i + 9) % 12],
    ];

    // Altered dominant chords
    chords[`${root}7b9`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 1) % 12],
    ];
    chords[`${root}7#9`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 3) % 12],
    ];
    chords[`${root}7b5`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 6) % 12], allNotes[(i + 10) % 12]];
    chords[`${root}7#5`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 8) % 12], allNotes[(i + 10) % 12]];
    chords[`${root}7#11`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 10) % 12],
      allNotes[(i + 6) % 12],
    ];

    // Major 7 altered
    chords[`${root} maj7#11`] = [
      root,
      allNotes[(i + 4) % 12],
      allNotes[(i + 7) % 12],
      allNotes[(i + 11) % 12],
      allNotes[(i + 6) % 12],
    ];
    chords[`${root} maj7#5`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 8) % 12], allNotes[(i + 11) % 12]];

    // Minor with major 7th
    chords[`${root}m maj7`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 7) % 12], allNotes[(i + 11) % 12]];

    // Minor add9
    chords[`${root}m add9`] = [root, allNotes[(i + 3) % 12], allNotes[(i + 7) % 12], allNotes[(i + 2) % 12]];

    // Add 11
    chords[`${root} add11`] = [root, allNotes[(i + 4) % 12], allNotes[(i + 7) % 12], allNotes[(i + 5) % 12]];

    // Power chord (5)
    chords[`${root}5`] = [root, allNotes[(i + 7) % 12]];

    // Common scales
    const map = (arr: number[]) => arr.map((x) => allNotes[(i + x) % 12]);
    scales[`${root} Major`] = map([0, 2, 4, 5, 7, 9, 11]);
    scales[`${root} Minor`] = map([0, 2, 3, 5, 7, 8, 10]);
    scales[`${root} Pentatonic Major`] = map([0, 2, 4, 7, 9]);
    scales[`${root} Pentatonic Minor`] = map([0, 3, 5, 7, 10]);
    scales[`${root} Phrygian`] = map([0, 1, 3, 5, 7, 8, 10]);
    scales[`${root} Phrygian Dominant`] = map([0, 1, 4, 5, 7, 8, 10]);
    scales[`${root} Blues`] = map([0, 3, 5, 6, 7, 10]);
    scales[`${root} Harmonic Minor`] = map([0, 2, 3, 5, 7, 8, 11]);
    scales[`${root} Melodic Minor`] = map([0, 2, 3, 5, 7, 9, 11]);
  });
  return { chords, scales };
};

export const getNoteAt = (base: string, fret: number) => {
  const i = allNotes.indexOf(base);
  if (i < 0) return "";
  return allNotes[(i + fret) % 12];
};
