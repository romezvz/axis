import { Buffers } from './buffers';

/** A running sound: its output node and how to stop it. */
export interface Voice {
  readonly output: GainNode;
  stop(): void;
}

/**
 * Building blocks handed to each sound. Everything created through the kit stops with the voice.
 * Works on a live `AudioContext` and on an `OfflineAudioContext` (used to measure loudness).
 */
export interface Kit {
  readonly context: BaseAudioContext;
  /** The voice's output: connect the sound's last node here. */
  readonly output: AudioNode;
  /** Context time at which the voice starts. */
  readonly start: number;
  readonly buffers: Buffers;
  /** A looping buffer, started at a random point so repeated starts never sound the same. */
  loop(buffer: AudioBuffer, destination: AudioNode): void;
  /** A sine LFO adding ±`depth` to each target. */
  lfo(frequency: number, depth: number, ...targets: AudioParam[]): void;
  filter(type: BiquadFilterType, frequency: number, q?: number): BiquadFilterNode;
  gain(value: number): GainNode;
  /** Stops `source` with the voice. Use for sources that run as long as the sound. */
  track(source: AudioScheduledSourceNode): void;
  /** A reverb send: returns the node to send into; the wet signal goes to `destination`. */
  reverb(impulse: AudioBuffer, wet: number, destination: AudioNode): AudioNode;
  /**
   * Calls `step(from, to)` for consecutive windows of the audio timeline, a little ahead of the
   * clock, so notes are scheduled sample-accurately however late the timer runs. Offline, the
   * whole rendering is scheduled at once.
   */
  schedule(step: (from: number, to: number) => void): void;
}

export type SoundBuilder = (kit: Kit) => void;

const FADE_S = 0.6;
const LOOKAHEAD_S = 2;
const SCHEDULER_MS = 250;

export function startVoice(
  context: BaseAudioContext,
  buffers: Buffers,
  build: SoundBuilder,
  trim: number,
): Voice {
  const start = context.currentTime;
  const output = context.createGain();
  output.gain.setValueAtTime(0, start);
  output.gain.linearRampToValueAtTime(trim, start + FADE_S);

  const sources: AudioScheduledSourceNode[] = [];
  const timers: ReturnType<typeof setInterval>[] = [];
  const offlineLength = 'length' in context ? (context as OfflineAudioContext).length : null;

  const kit: Kit = {
    context,
    output,
    start,
    buffers,
    loop(buffer, destination) {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(destination);
      source.start(start, Math.random() * buffer.duration);
      sources.push(source);
    },
    lfo(frequency, depth, ...targets) {
      const oscillator = context.createOscillator();
      const amount = context.createGain();
      oscillator.frequency.value = frequency;
      amount.gain.value = depth;
      oscillator.connect(amount);
      targets.forEach((target) => amount.connect(target));
      oscillator.start(start);
      sources.push(oscillator);
    },
    filter(type, frequency, q = 0.7) {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      return node;
    },
    gain(value) {
      const node = context.createGain();
      node.gain.value = value;
      return node;
    },
    track(source) {
      sources.push(source);
    },
    reverb(impulse, wet, destination) {
      const convolver = context.createConvolver();
      convolver.buffer = impulse;
      const send = context.createGain();
      const level = context.createGain();
      level.gain.value = wet;
      send.connect(convolver).connect(level).connect(destination);
      return send;
    },
    schedule(step) {
      if (offlineLength !== null) {
        step(start, offlineLength / context.sampleRate);
        return;
      }
      let until = start;
      const run = () => {
        const to = context.currentTime + LOOKAHEAD_S;
        if (to <= until) return;
        step(until, to);
        until = to;
      };
      run();
      timers.push(setInterval(run, SCHEDULER_MS));
    },
  };

  build(kit);

  return {
    output,
    stop: () => {
      timers.forEach(clearInterval);
      const at = context.currentTime;
      output.gain.cancelScheduledValues(at);
      output.gain.setValueAtTime(output.gain.value, at);
      output.gain.linearRampToValueAtTime(0, at + FADE_S);
      sources.forEach((source) => source.stop(at + FADE_S + 0.05));
      setTimeout(() => output.disconnect(), (FADE_S + 0.2) * 1000);
    },
  };
}

/** Frequency of a MIDI note. */
export const mtof = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export const random = (min: number, max: number) => min + Math.random() * (max - min);

export const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
