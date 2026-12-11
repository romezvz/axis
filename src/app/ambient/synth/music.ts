import { Kit, mtof, pick, random } from './kit';

/*
 * Generative music: an endless arrangement composed as it plays, from chord progressions and
 * rhythm patterns picked at random. It never loops, needs no files and no licence.
 */

type Quality = 'maj7' | 'maj9' | 'm7' | 'm9' | 'm11' | 'dom9' | 'dom13' | 'sus9';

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
const PROGRESSIONS: readonly (readonly [number, Quality])[][] = [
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

const MAJOR_PENTATONIC = [0, 2, 4, 7, 9];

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
    const notes = QUALITIES[quality].map((interval) => {
      let note = root + 12 + interval;
      while (note > 79) note -= 12;
      return note;
    });
    notes.sort((a, b) => a - b);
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
      const note = 76 + key + MAJOR_PENTATONIC[step % 5] + 12 * Math.floor(step / 5);
      chime(c, chimes, note > 93 ? note - 12 : note, chimeTime, random(0.08, 0.16));
      chimeTime += random(2.5, 7.5);
    }
  });
}

/**
 * Electric piano: a sine carrier frequency-modulated by a sine at the same pitch. The modulation
 * fades after the attack, which gives the bell-like "tine" then a round, mellow sustain.
 */
function electricPiano(
  c: BaseAudioContext,
  destination: AudioNode,
  wow: AudioNode,
  midi: number,
  at: number,
  velocity: number,
  duration: number,
): void {
  const frequency = mtof(midi);
  const level = velocity * (midi > 72 ? 0.75 : 1);
  const carrier = c.createOscillator();
  carrier.frequency.value = frequency;
  carrier.detune.value = random(-3, 3);
  const modulator = c.createOscillator();
  modulator.frequency.value = frequency;
  const depth = c.createGain();
  depth.gain.setValueAtTime(frequency * 1.4 * level, at);
  depth.gain.exponentialRampToValueAtTime(Math.max(1, frequency * 0.12), at + 0.9);
  modulator.connect(depth).connect(carrier.frequency);
  wow.connect(carrier.detune);
  wow.connect(modulator.detune);

  const envelope = c.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(level, at + 0.006);
  envelope.gain.setTargetAtTime(level * 0.3, at + 0.006, 0.5);
  envelope.gain.setTargetAtTime(0, at + duration, 0.25);
  carrier.connect(envelope).connect(destination);

  const end = at + duration + 1.6;
  carrier.start(at);
  modulator.start(at);
  carrier.stop(end);
  modulator.stop(end);
  carrier.onended = () => {
    wow.disconnect(carrier.detune);
    wow.disconnect(modulator.detune);
  };
}

function bassNote(
  c: BaseAudioContext,
  destination: AudioNode,
  midi: number,
  at: number,
  velocity: number,
  duration: number,
): void {
  const oscillator = c.createOscillator();
  oscillator.type = 'triangle';
  oscillator.frequency.value = mtof(midi);
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(velocity, at + 0.012);
  envelope.gain.setTargetAtTime(velocity * 0.6, at + 0.012, 0.4);
  envelope.gain.setTargetAtTime(0, at + duration, 0.06);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.5);
}

function kick(c: BaseAudioContext, destination: AudioNode, at: number, velocity: number): void {
  const oscillator = c.createOscillator();
  oscillator.frequency.setValueAtTime(110, at);
  oscillator.frequency.exponentialRampToValueAtTime(46, at + 0.11);
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(velocity, at);
  envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.38);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(at);
  oscillator.stop(at + 0.4);
}

function snare(
  c: BaseAudioContext,
  kit: Kit,
  destination: AudioNode,
  at: number,
  velocity: number,
): void {
  const noise = c.createBufferSource();
  noise.buffer = kit.buffers.white;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1800;
  band.Q.value = 0.8;
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(velocity * 0.55, at);
  envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.17);
  noise.connect(band).connect(envelope).connect(destination);
  noise.start(at, Math.random() * 4, 0.2);

  const body = c.createOscillator();
  body.type = 'triangle';
  body.frequency.value = 185;
  const bodyEnvelope = c.createGain();
  bodyEnvelope.gain.setValueAtTime(velocity * 0.35, at);
  bodyEnvelope.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
  body.connect(bodyEnvelope).connect(destination);
  body.start(at);
  body.stop(at + 0.1);
}

function hat(
  c: BaseAudioContext,
  kit: Kit,
  destination: AudioNode,
  at: number,
  velocity: number,
): void {
  const noise = c.createBufferSource();
  noise.buffer = kit.buffers.white;
  const high = c.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 7000;
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(velocity * 0.22, at);
  envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.04);
  noise.connect(high).connect(envelope).connect(destination);
  noise.start(at, Math.random() * 4, 0.05);
}

/** Pad note: detuned saw and triangle with a long swell in and out. */
function padNote(
  c: BaseAudioContext,
  destination: AudioNode,
  midi: number,
  at: number,
  duration: number,
  velocity: number,
): void {
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(velocity, at + 3.5);
  envelope.gain.setValueAtTime(velocity, at + duration - 3);
  envelope.gain.linearRampToValueAtTime(0, at + duration);
  envelope.connect(destination);
  for (const [type, detune] of [
    ['sawtooth', -6],
    ['sawtooth', 6],
    ['triangle', 0],
  ] as const) {
    const oscillator = c.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = mtof(midi);
    oscillator.detune.value = detune;
    oscillator.connect(envelope);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.1);
  }
}

/** Bell: a sine plus an inharmonic partial, decaying over a few seconds. */
function chime(
  c: BaseAudioContext,
  destination: AudioNode,
  midi: number,
  at: number,
  velocity: number,
): void {
  const pan = c.createStereoPanner();
  pan.pan.value = random(-0.6, 0.6);
  pan.connect(destination);
  for (const [ratio, level, decay] of [
    [1, 1, 3.5],
    [2.756, 0.25, 1.2],
  ] as const) {
    const oscillator = c.createOscillator();
    oscillator.frequency.value = mtof(midi) * ratio;
    const envelope = c.createGain();
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(velocity * level, at + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    oscillator.connect(envelope).connect(pan);
    oscillator.start(at);
    oscillator.stop(at + decay + 0.05);
  }
}

/** Soft clipping curve: gentle warmth at normal levels, no harsh distortion on peaks. */
function saturation(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}
