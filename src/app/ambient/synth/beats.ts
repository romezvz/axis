import { MAJOR_PENTATONIC, PROGRESSIONS, voicing, within } from './harmony';
import {
  bassNote,
  brush,
  electricPiano,
  hat,
  kick,
  padNote,
  piano,
  saturation,
  snare,
} from './instruments';
import { Kit, pick, random } from './kit';

/*
 * Generative music with a beat: an endless arrangement composed as it plays, from chord
 * progressions and rhythm patterns picked at random. It never loops, needs no files and no licence.
 */

/** Lofi hip hop: electric piano chords, bass, swung dusty drums, vinyl crackle and tape wobble. */
export function lofi(kit: Kit): void {
  const { context: c } = kit;
  const bpm = Math.round(random(70, 78));
  const beat = 60 / bpm;
  const bar = beat * 4;
  /** Off-beat eighths land late: the lazy swing of the genre. */
  const swing = beat * 0.12;

  // Mix: instruments → warm saturation → low-pass "tape" tone → output; vinyl noise on top.
  const tone = kit.filter('lowpass', 3600, 0.5);
  tone.connect(kit.output);
  kit.lfo(0.07, 500, tone.frequency);
  const bus = c.createWaveShaper();
  bus.curve = saturation(1.6);
  bus.connect(tone);
  const room = kit.reverb(kit.buffers.roomReverb, 0.5, tone);

  const keys = kit.gain(0.2);
  keys.connect(bus);
  keys.connect(room);
  const bass = kit.filter('lowpass', 240, 0.6);
  bass.connect(kit.gain(0.55)).connect(bus);
  const drums = kit.filter('lowpass', 5200, 0.5);
  const drumLevel = kit.gain(0.5);
  drums.connect(drumLevel).connect(bus);
  drumLevel.connect(room);

  const crackle = kit.filter('highpass', 900);
  kit.loop(kit.buffers.vinyl, crackle);
  crackle.connect(kit.gain(0.18)).connect(kit.output);
  const hiss = kit.filter('bandpass', 5000, 0.4);
  kit.loop(kit.buffers.pink, hiss);
  hiss.connect(kit.gain(0.01)).connect(kit.output);

  // Tape wow and flutter: one slow wobble shared by every piano note's pitch, in cents.
  const wow = kit.gain(0);
  kit.lfo(0.42, 7, wow.gain);
  kit.lfo(5.3, 1.2, wow.gain);
  const one = c.createConstantSource();
  one.connect(wow);
  one.start(kit.start);
  kit.track(one);

  let key = Math.floor(random(0, 12));
  let progression = pick(PROGRESSIONS);
  let kicks = pick(KICK_PATTERNS);
  let barIndex = 0;
  let barTime = kit.start + 0.3;

  const offbeat = (position: number) => {
    const eighth = position * 2;
    if (Math.abs(eighth - Math.round(eighth)) > 0.01) return swing * 0.5; // sixteenths
    return Math.round(eighth) % 2 === 1 ? swing : 0;
  };
  const at = (start: number, position: number) =>
    start + position * beat + offbeat(position) + random(-0.006, 0.006);

  const playBar = (index: number, start: number) => {
    const phrase = index % 16;
    if (phrase === 0 && index > 0) {
      progression = pick(PROGRESSIONS);
      kicks = pick(KICK_PATTERNS);
      if (Math.random() < 0.3) key = (key + 5) % 12; // up a fourth now and then
    }
    const [degree, quality] = progression[index % 4];
    let root = 43 + ((key + degree) % 12); // G2 to F#3
    if (root > 50) root -= 12;

    // Chord, rolled slightly from the bottom; sometimes hit again on the "and" of 3.
    const notes = voicing(root, quality);
    notes.forEach((note, i) =>
      electricPiano(c, keys, wow, note, start + i * 0.02, random(0.42, 0.52), beat * 2.6),
    );
    if (Math.random() < 0.55) {
      const again = at(start, 2.5);
      notes.forEach((note, i) =>
        electricPiano(c, keys, wow, note, again + i * 0.012, random(0.24, 0.3), beat * 1.3),
      );
    }

    // Sparse melody from the key's pentatonic scale, in a third of the bars.
    if (index > 3 && Math.random() < 0.35) {
      let step = Math.floor(random(0, 5));
      const count = 1 + Math.floor(random(0, 3));
      const positions = [0.5, 1, 1.5, 2, 3, 3.5].sort(() => Math.random() - 0.5).slice(0, count);
      positions.sort((a, b) => a - b);
      for (const position of positions) {
        step = Math.max(0, Math.min(9, step + pick([-1, 1, 1, 2])));
        const note = 72 + key + MAJOR_PENTATONIC[step % 5] + 12 * Math.floor(step / 5);
        electricPiano(c, keys, wow, note > 88 ? note - 12 : note, at(start, position), 0.26, beat);
      }
    }

    // Bass: root on the one, then the root, fifth or octave on the "and" of 3.
    bassNote(c, bass, root - 12, start, 0.9, beat * 1.7);
    if (Math.random() < 0.75) {
      bassNote(c, bass, root - 12 + pick([0, 7, 12]), at(start, 2.5), 0.7, beat * 1.1);
    }

    // Drums: two bars of intro without them; the last two bars of each phrase drop kick and snare.
    if (index < 2) return;
    const breakdown = phrase >= 14;
    for (let eighth = 0; eighth < 8; eighth++) {
      if (Math.random() < 0.08) continue;
      hat(c, kit, drums, at(start, eighth / 2), eighth % 2 === 0 ? 0.5 : 0.3);
    }
    if (Math.random() < 0.2) hat(c, kit, drums, at(start, pick([1.75, 3.25, 3.75])), 0.2);
    if (breakdown) return;
    kicks.forEach((position) => kick(c, drums, at(start, position), 0.95));
    snare(c, kit, drums, at(start, 1), 0.7);
    snare(c, kit, drums, at(start, 3), 0.7);
    if (Math.random() < 0.3) snare(c, kit, drums, at(start, 3.75), 0.18);
  };

  kit.schedule((_, to) => {
    while (barTime < to) {
      playBar(barIndex, barTime);
      barIndex++;
      barTime += bar;
    }
  });
}

const KICK_PATTERNS: readonly (readonly number[])[] = [
  [0, 2.5],
  [0, 1.75, 2.5],
  [0, 2.5, 3.25],
  [0, 0.75, 2.5],
];

/** Lofi for the small hours: half as fast, muffled, on a bed of pads and with barely a beat. */
export function night(kit: Kit): void {
  const { context: c } = kit;
  const beat = 60 / random(58, 63);
  const bar = beat * 4;

  const tone = kit.filter('lowpass', 2100, 0.4);
  tone.connect(kit.output);
  kit.lfo(0.05, 350, tone.frequency);
  const hall = kit.reverb(kit.buffers.hallReverb, 0.6, tone);
  const keys = kit.gain(0.29);
  keys.connect(tone);
  keys.connect(hall);
  const pads = kit.filter('lowpass', 620, 0.4);
  const padLevel = kit.gain(0.075);
  pads.connect(padLevel).connect(kit.output);
  padLevel.connect(hall);
  const bass = kit.filter('lowpass', 190, 0.6);
  bass.connect(kit.gain(0.34)).connect(kit.output);
  const drums = kit.gain(0.34);
  drums.connect(tone);
  drums.connect(hall);
  const crackle = kit.filter('bandpass', 2200, 0.4);
  kit.loop(kit.buffers.vinyl, crackle);
  crackle.connect(kit.gain(0.16)).connect(kit.output);

  // The tape turns a little slower and wobbles a little more than in Lofi.
  const wow = kit.gain(0);
  kit.lfo(0.3, 9, wow.gain);
  const one = c.createConstantSource();
  one.connect(wow);
  one.start(kit.start);
  kit.track(one);

  const key = Math.floor(random(0, 12));
  let progression = pick(PROGRESSIONS);
  let index = 0;
  let time = kit.start + 0.2;

  /** Two bars on one chord. */
  const play = (n: number, start: number) => {
    if (n % 8 === 0 && n > 0) progression = pick(PROGRESSIONS);
    const [degree, quality] = progression[n % 4];
    const root = within(41, key + degree);
    const notes = voicing(root, quality, 74);
    notes.forEach((note) => padNote(c, pads, note - 12, start, bar * 2 + 2.5, 0.55));
    notes.forEach((note, i) =>
      electricPiano(c, keys, wow, note, start + i * 0.05, random(0.34, 0.42), beat * 4),
    );
    // One or two notes answer the chord in the second bar.
    const answers = pick([[], [4.5], [5], [4.5, 6], [5, 6.5]]);
    answers.forEach((position) => {
      const note = within(72, key + pick(MAJOR_PENTATONIC));
      electricPiano(c, keys, wow, note, start + position * beat, random(0.16, 0.24), beat * 2);
    });
    bassNote(c, bass, root - 12, start, 0.85, bar * 0.9);
    bassNote(
      c,
      bass,
      root - 12,
      start + bar + (Math.random() < 0.4 ? beat * 1.5 : 0),
      0.6,
      beat * 2,
    );
    if (n < 1 || n % 8 === 7) return;
    for (const from of [start, start + bar]) {
      kick(c, drums, from, 0.8);
      if (Math.random() < 0.5) kick(c, drums, from + beat * 2.5, 0.45);
      snare(c, kit, drums, from + beat * 2 + 0.02, 0.32);
    }
  };

  kit.schedule((_, to) => {
    while (time < to) {
      play(index++, time);
      time += bar * 2;
    }
  });
}

/** A piano trio in a quiet room: soft piano chords, a walking bass and brushes, in swing. */
export function jazz(kit: Kit): void {
  const { context: c } = kit;
  const beat = 60 / random(80, 90);
  const bar = beat * 4;
  /** The second half of each beat falls on its last third: swing. */
  const at = (start: number, position: number) => {
    const whole = Math.floor(position);
    return start + (whole + (position > whole ? 0.65 : 0)) * beat + random(-0.008, 0.008);
  };

  const tone = kit.filter('lowpass', 5200, 0.4);
  tone.connect(kit.output);
  const room = kit.reverb(kit.buffers.roomReverb, 0.45, tone);
  const keys = kit.gain(0.42);
  keys.connect(tone);
  keys.connect(room);
  const bass = kit.filter('lowpass', 420, 0.5);
  bass.connect(kit.gain(0.36)).connect(tone);
  const drums = kit.gain(0.5);
  drums.connect(tone);
  drums.connect(room);

  const key = Math.floor(random(0, 12));
  let progression = pick(PROGRESSIONS);
  let index = 0;
  let time = kit.start + 0.2;
  let step = 5;

  const play = (n: number, start: number) => {
    if (n % 16 === 0 && n > 0) progression = pick(PROGRESSIONS);
    const [degree, quality] = progression[n % 4];
    const root = within(38, key + degree);
    const next = within(38, key + progression[(n + 1) % 4][0]);
    const notes = voicing(root + 5 > 48 ? root : root + 12, quality, 72);

    pick([[0], [0, 1.5], [0.5, 2.5], [0, 2.5], [1.5]]).forEach((position, i) =>
      notes.forEach((note, string) =>
        piano(
          kit,
          keys,
          note,
          at(start, position) + string * 0.008,
          random(0.2, 0.27) - i * 0.04,
          beat * (i === 0 ? 1.8 : 0.9),
        ),
      ),
    );

    // The bass walks: root, two notes of the chord and a step towards the next root.
    const minor = quality.startsWith('m') && !quality.startsWith('maj');
    const line = [root, root + (minor ? 3 : 4), root + 7, next + pick([-1, 1, 2])];
    line.forEach((note, i) =>
      bassNote(c, bass, note, at(start, i), i === 0 ? 0.85 : random(0.6, 0.72), beat * 0.8),
    );

    // A short phrase over half of the bars, moving by steps.
    if (n > 3 && Math.random() < 0.5) {
      pick([
        [0.5, 1, 2],
        [1, 1.5, 2.5],
        [2, 2.5, 3],
        [0, 1.5],
        [2.5, 3.5],
      ]).forEach((position) => {
        step = Math.max(1, Math.min(9, step + pick([-2, -1, -1, 1, 1, 2])));
        const note = within(65, key) + MAJOR_PENTATONIC[step % 5] + 12 * Math.floor(step / 5);
        piano(kit, keys, note, at(start, position), random(0.26, 0.38), beat * 1.2);
      });
    }

    for (let i = 0; i < 4; i++) {
      brush(kit, drums, at(start, i), i % 2 ? 0.34 : 0.2, beat * 0.8);
      hat(c, kit, drums, at(start, i), i % 2 ? 0.2 : 0.12);
      if (i % 2 && Math.random() < 0.8) hat(c, kit, drums, at(start, i + 0.5), 0.1);
    }
  };

  kit.schedule((_, to) => {
    while (time < to) {
      play(index++, time);
      time += bar;
    }
  });
}
