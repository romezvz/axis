import { Kit, mtof, random } from './kit';

/* The instruments: each call plays one note or hit at an exact time of the audio clock. */

/**
 * Electric piano: a sine carrier frequency-modulated by a sine at the same pitch. The modulation
 * fades after the attack, which gives the bell-like "tine" then a round, mellow sustain.
 */
export function electricPiano(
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

export function bassNote(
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

export function kick(
  c: BaseAudioContext,
  destination: AudioNode,
  at: number,
  velocity: number,
): void {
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

export function snare(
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

export function hat(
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
export function padNote(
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
export function chime(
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
export function saturation(drive: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

/** A soft felt piano: a rendered string (see `Buffers.piano`), darker the softer it is played. */
export function piano(
  kit: Kit,
  destination: AudioNode,
  midi: number,
  at: number,
  velocity: number,
  duration = 5,
): void {
  strike(kit, destination, kit.buffers.piano(midi), at, velocity, duration, 700 + 4200 * velocity);
}

/** A nylon string, plucked with the finger (see `Buffers.guitar`). */
export function guitar(
  kit: Kit,
  destination: AudioNode,
  midi: number,
  at: number,
  velocity: number,
  duration = 3.5,
): void {
  strike(
    kit,
    destination,
    kit.buffers.guitar(midi),
    at,
    velocity,
    duration,
    1400 + 3200 * velocity,
  );
}

function strike(
  { context: c }: Kit,
  destination: AudioNode,
  note: { buffer: AudioBuffer; rate: number },
  at: number,
  velocity: number,
  duration: number,
  brightness: number,
): void {
  const source = c.createBufferSource();
  source.buffer = note.buffer;
  source.playbackRate.value = note.rate;
  const tone = c.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = brightness;
  tone.Q.value = 0.4;
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(velocity, at);
  envelope.gain.setTargetAtTime(0, at + duration, 0.18);
  source.connect(tone).connect(envelope).connect(destination);
  source.start(at);
  source.stop(at + duration + 1);
}

/** Brush on a snare: a short sweep of noise that swells and fades, with no hit. */
export function brush(
  kit: Kit,
  destination: AudioNode,
  at: number,
  velocity: number,
  length: number,
): void {
  const { context: c } = kit;
  const noise = c.createBufferSource();
  noise.buffer = kit.buffers.pink;
  const band = kit.filter('bandpass', random(2300, 2900), 0.5);
  const envelope = c.createGain();
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(velocity, at + length * 0.35);
  envelope.gain.linearRampToValueAtTime(0, at + length);
  noise.connect(band).connect(envelope).connect(destination);
  noise.start(at, Math.random() * 4, length + 0.05);
}
