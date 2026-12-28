import { pick } from './kit';

/* Chords and scales shared by every piece. Degrees are semitones above the key. */

export type Quality = 'maj7' | 'maj9' | 'm7' | 'm9' | 'm11' | 'dom9' | 'dom13' | 'sus9';

/** Chord tones above the root, in semitones. The root itself is left to the bass. */
const QUALITIES: Record<Quality, readonly number[]> = {
  maj7: [4, 7, 11],
  maj9: [4, 7, 11, 14],
  m7: [3, 7, 10],
  m9: [3, 7, 10, 14],
  m11: [3, 10, 14, 17],
  dom9: [4, 10, 14],
  dom13: [4, 10, 14, 21],
  sus9: [5, 10, 14],
};

/** Four-bar progressions: [degree in semitones from the key, quality]. */
export const PROGRESSIONS: readonly (readonly [number, Quality])[][] = [
  [
    [2, 'm9'],
    [7, 'dom13'],
    [0, 'maj9'],
    [9, 'm9'],
  ],
  [
    [5, 'maj9'],
    [4, 'm7'],
    [2, 'm9'],
    [0, 'maj9'],
  ],
  [
    [9, 'm9'],
    [2, 'm11'],
    [7, 'sus9'],
    [0, 'maj7'],
  ],
  [
    [0, 'maj9'],
    [9, 'm7'],
    [5, 'maj7'],
    [7, 'dom9'],
  ],
  [
    [2, 'm9'],
    [4, 'm7'],
    [5, 'maj9'],
    [7, 'sus9'],
  ],
];

export const MAJOR_PENTATONIC = [0, 2, 4, 7, 9];

/** The chord's notes above `root`, from low to high and never higher than `top`. */
export function voicing(root: number, quality: Quality, top = 79): number[] {
  return QUALITIES[quality]
    .map((interval) => {
      let note = root + 12 + interval;
      while (note > top) note -= 12;
      return note;
    })
    .sort((a, b) => a - b);
}

/** Where each chord of the key may go next: always somewhere restful. */
const NEXT: Record<number, readonly number[]> = {
  0: [5, 9, 4, 7],
  2: [7, 5],
  4: [9, 5],
  5: [0, 0, 7, 2],
  7: [0, 9],
  9: [5, 2, 4],
};

/** An endless walk through the chords of a major key: each call gives the next degree. */
export function wander(): () => number {
  let degree = 5;
  return () => (degree = pick(NEXT[degree]));
}

/** Third of the chord on that degree, in semitones: minor on the second, third and sixth. */
export const third = (degree: number) => ([2, 4, 9].includes(degree) ? 3 : 4);

/** The same note, moved by octaves to sit from `low` to the eleven semitones above it. */
export const within = (low: number, note: number) => low + ((((note - low) % 12) + 12) % 12);
