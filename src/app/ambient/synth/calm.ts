import { MAJOR_PENTATONIC, third, wander, within } from './harmony';
import { chime, guitar as pluck, padNote, piano as strike } from './instruments';
import { Kit, mtof, pick, random } from './kit';

/* Generative music with no beat, to stay behind the work: nothing in it asks for attention. */

/** Calm ambient: slow evolving pads, a low drone and scattered chimes in a large hall. */
export function calm(kit: Kit): void {
  const { context: c } = kit;
  const key = Math.floor(random(0, 12));
  const chords: readonly (readonly [number, readonly number[]])[] = [
    [0, [0, 7, 14, 16]],
    [5, [0, 7, 11, 16]],
    [9, [0, 7, 10, 15]],
    [7, [0, 5, 7, 14]],
    [2, [0, 7, 10, 15]],
    [4, [0, 7, 10, 14]],
  ];

  const hall = kit.reverb(kit.buffers.hallReverb, 0.9, kit.output);
  const pad = kit.filter('lowpass', 900, 0.4);
  kit.lfo(0.035, 350, pad.frequency);
  const padLevel = kit.gain(0.11);
  pad.connect(padLevel);
  padLevel.connect(kit.output);
  padLevel.connect(hall);
  const chimes = kit.gain(0.5);
  chimes.connect(kit.output);
  chimes.connect(hall);

  // A soft drone on the key's root, breathing slowly.
  const drone = c.createOscillator();
  drone.frequency.value = mtof(36 + key);
  const droneLevel = kit.gain(0.1);
  kit.lfo(0.05, 0.04, droneLevel.gain);
  drone.connect(droneLevel).connect(kit.output);
  drone.start(kit.start);
  kit.track(drone);
  const rumble = kit.filter('lowpass', 120);
  kit.loop(kit.buffers.brown, rumble);
  rumble.connect(kit.gain(0.15)).connect(kit.output);

  const chordLength = 10;
  let chordTime = kit.start;
  let chimeTime = kit.start + random(3, 6);
  let last = -1;

  kit.schedule((_, to) => {
    while (chordTime < to) {
      let index: number;
      do index = Math.floor(random(0, chords.length));
      while (index === last);
      last = index;
      const [degree, intervals] = chords[index];
      let root = 48 + ((key + degree) % 12);
      if (root > 53) root -= 12;
      intervals.forEach((interval) =>
        padNote(c, pad, root + interval, chordTime, chordLength + 3, random(0.5, 0.65)),
      );
      chordTime += chordLength;
    }
    while (chimeTime < to) {
      const step = Math.floor(random(0, 10));
      const note = 72 + key + MAJOR_PENTATONIC[step % 5] + 12 * Math.floor(step / 5);
      chime(c, chimes, note > 93 ? note - 12 : note, chimeTime, random(0.08, 0.16));
      chimeTime += random(2.5, 7.5);
    }
  });
}

/** A felt piano alone in a large hall: a slow chord, a few notes over it and silence. */
export function piano(kit: Kit): void {
  const hall = kit.reverb(kit.buffers.hallReverb, 0.7, kit.output);
  const keys = kit.gain(0.6);
  keys.connect(kit.output);
  keys.connect(hall);

  const key = Math.floor(random(0, 12));
  const next = wander();
  let time = kit.start + 0.3;
  let step = 5;

  kit.schedule((_, to) => {
    while (time < to) {
      const degree = next();
      const root = within(40, key + degree);
      // Left hand: the chord opens from the bottom, one finger after another.
      const pace = random(0.42, 0.6);
      [0, 7, 12 + third(degree), 19].forEach((interval, i) =>
        strike(kit, keys, root + interval, time + i * pace, random(0.3, 0.38) - i * 0.03, 6),
      );
      // Right hand: two to four notes that move by steps, late and uneven.
      let at = time + pace * 4 + random(0, 0.4);
      const count = pick([2, 3, 3, 4]);
      for (let i = 0; i < count; i++) {
        step = Math.max(0, Math.min(8, step + pick([-2, -1, -1, 1, 1, 2])));
        const note = within(67, key) + MAJOR_PENTATONIC[step % 5] + 12 * Math.floor(step / 5);
        strike(kit, keys, note, at, random(0.24, 0.38), 5);
        at += pace * pick([1, 2, 2, 3]);
      }
      time = Math.max(at, time + 6) + random(0.4, 1.4);
    }
  });
}

/** Fingers on nylon strings: one slow broken chord after another. */
export function guitar(kit: Kit): void {
  const tone = kit.filter('lowpass', 4200, 0.4);
  tone.connect(kit.output);
  const room = kit.reverb(kit.buffers.hallReverb, 0.35, tone);
  const strings = kit.gain(0.6);
  strings.connect(tone);
  strings.connect(room);

  const half = 30 / random(60, 68);
  const key = Math.floor(random(0, 12));
  const next = wander();
  let pattern = pick(PICKING);
  let index = 0;
  let time = kit.start + 0.3;

  kit.schedule((_, to) => {
    while (time < to) {
      if (index % 8 === 0) pattern = pick(PICKING);
      const degree = next();
      const root = within(40, key + degree);
      const tones = [0, 7, 12, 12 + third(degree), 19, 24].map((interval) => root + interval);
      // The last bar of every four lets the strings ring.
      const notes = index % 4 === 3 ? pattern.slice(0, 5) : pattern;
      notes.forEach((string, i) => {
        if (i > 0 && Math.random() < 0.06) return;
        const accent = i === 0 ? 0.62 : i === 4 ? 0.48 : 0.38;
        pluck(
          kit,
          strings,
          tones[string],
          time + i * half + random(-0.012, 0.012),
          accent * random(0.85, 1.1),
        );
      });
      time += half * 8;
      index++;
    }
  });
}

/** Which string each eighth of the bar plucks, from the bass up. */
const PICKING: readonly (readonly number[])[] = [
  [0, 2, 3, 4, 3, 2, 3, 2],
  [0, 1, 3, 4, 5, 4, 3, 1],
  [0, 3, 2, 4, 1, 3, 2, 4],
  [0, 2, 4, 3, 5, 3, 4, 2],
];
