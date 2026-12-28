import { MAJOR_PENTATONIC, PROGRESSIONS, third, voicing, wander, within } from './harmony';

const MAJOR = [0, 2, 4, 5, 7, 9, 11];

describe('harmony', () => {
  it('walks through chords that never leave the key', () => {
    const next = wander();
    for (let i = 0; i < 200; i++) {
      const degree = next();
      for (const interval of [0, third(degree), 7]) {
        expect(MAJOR).toContain((degree + interval) % 12);
      }
    }
    MAJOR_PENTATONIC.forEach((step) => expect(MAJOR).toContain(step));
  });

  it('keeps every chord inside its range, from low to high', () => {
    for (const [degree, quality] of PROGRESSIONS.flat()) {
      const notes = voicing(within(41, degree), quality, 74);
      expect(notes).toEqual([...notes].sort((a, b) => a - b));
      expect(notes.at(-1)).toBeLessThanOrEqual(74);
    }
  });

  it('moves a note by octaves only', () => {
    for (let note = 0; note < 100; note++) {
      const moved = within(41, note);
      expect(moved >= 41 && moved < 53 && (moved - note) % 12 === 0).toBe(true);
    }
  });
});
