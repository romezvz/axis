import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, effect, inject, signal, untracked } from '@angular/core';
import { AudioService } from '../core/audio.service';
import { isFiniteNumber, isRecord, oneOf, storedSignal } from '../core/storage';

export const AMBIENT_SOUNDS = ['off', 'rain', 'ocean', 'forest', 'white', 'brown'] as const;
export type AmbientSound = (typeof AMBIENT_SOUNDS)[number];

export interface AmbientSettings {
  readonly sound: AmbientSound;
  /** 0 to 100. */
  readonly volume: number;
}

const DEFAULT_AMBIENT: AmbientSettings = { sound: 'off', volume: 60 };
const FADE_S = 0.4;

/** A running sound: its output node and how to stop it. */
interface Voice {
  readonly output: GainNode;
  stop(): void;
}

/**
 * Ambient sounds synthesised with the Web Audio API from generated noise: nothing to download or
 * license, and they work offline. The last sound and volume are remembered; after a reload the
 * sound starts again on the first interaction, because browsers block audio until then.
 */
@Injectable({ providedIn: 'root' })
export class AmbientService {
  private readonly audio = inject(AudioService);
  private readonly document = inject(DOCUMENT);
  private readonly store = storedSignal<AmbientSettings>(
    'ambient',
    () => DEFAULT_AMBIENT,
    parseAmbient,
  );
  private master: GainNode | null = null;
  private voice: Voice | null = null;
  private playing: AmbientSound = 'off';
  private noise: Record<'white' | 'pink' | 'brown', AudioBuffer> | null = null;

  readonly settings = this.store.value;
  /** True while a saved sound waits for the first interaction to start. */
  readonly waiting = signal(false);

  constructor() {
    effect(() => {
      const { sound, volume } = this.settings();
      untracked(() => this.apply(sound, volume));
    });

    const onGesture = () => {
      if (!this.waiting()) return;
      this.audio.unlock();
      this.apply(this.settings().sound, this.settings().volume);
    };
    this.document.addEventListener('pointerdown', onGesture, true);
    this.document.addEventListener('keydown', onGesture, true);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('pointerdown', onGesture, true);
      this.document.removeEventListener('keydown', onGesture, true);
      this.voice?.stop();
    });
  }

  select(sound: AmbientSound): void {
    this.audio.unlock();
    this.store.update((settings) => ({ ...settings, sound }));
  }

  setVolume(volume: number): void {
    this.store.update((settings) => ({ ...settings, volume: clampVolume(volume) }));
  }

  reset(): void {
    this.store.reset();
  }

  private apply(sound: AmbientSound, volume: number): void {
    const context = this.audio.get();
    if (!context) return;
    if (sound !== 'off' && context.state !== 'running') {
      this.waiting.set(true);
      context.onstatechange = () => {
        if (context.state === 'running' && this.waiting()) {
          this.apply(this.settings().sound, this.settings().volume);
        }
      };
      return;
    }
    this.waiting.set(false);

    if (!this.master) {
      this.master = context.createGain();
      this.master.connect(context.destination);
    }
    // Perceived loudness grows roughly with the square of the gain.
    this.master.gain.setTargetAtTime((volume / 100) ** 2, context.currentTime, 0.05);

    if (sound === this.playing) return;
    this.playing = sound;
    this.voice?.stop();
    this.voice = sound === 'off' ? null : this.build(context, sound);
    this.voice?.output.connect(this.master);
  }

  private build(context: AudioContext, sound: Exclude<AmbientSound, 'off'>): Voice {
    const noise = (this.noise ??= createNoise(context));
    const output = context.createGain();
    const now = context.currentTime;
    output.gain.setValueAtTime(0, now);
    output.gain.linearRampToValueAtTime(1, now + FADE_S);

    const sources: AudioScheduledSourceNode[] = [];
    const loop = (buffer: AudioBuffer) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.start(now, Math.random() * buffer.duration);
      sources.push(source);
      return source;
    };
    const lfo = (frequency: number, depth: number, target: AudioParam) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.value = depth;
      oscillator.connect(gain).connect(target);
      oscillator.start(now);
      sources.push(oscillator);
    };
    const filter = (type: BiquadFilterType, frequency: number, q = 0.7) => {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = q;
      return node;
    };
    const level = (value: number) => {
      const node = context.createGain();
      node.gain.value = value;
      return node;
    };
    let timer: ReturnType<typeof setTimeout> | undefined;

    switch (sound) {
      case 'white':
        loop(noise.white).connect(level(0.22)).connect(output);
        break;
      case 'brown':
        loop(noise.brown).connect(level(0.9)).connect(output);
        break;
      case 'rain': {
        // Steady hiss of drops plus a soft low layer; a slow drift keeps it from sounding static.
        const hiss = level(0.5);
        loop(noise.pink)
          .connect(filter('highpass', 600))
          .connect(filter('lowpass', 9000))
          .connect(hiss);
        lfo(0.13, 0.08, hiss.gain);
        hiss.connect(output);
        loop(noise.brown).connect(filter('lowpass', 400)).connect(level(0.35)).connect(output);
        break;
      }
      case 'ocean': {
        // Swells about every 9 s: volume and brightness rise and fall together.
        const swell = level(0.55);
        const tone = filter('lowpass', 700);
        loop(noise.brown).connect(tone).connect(swell).connect(output);
        lfo(0.11, 0.4, swell.gain);
        lfo(0.11, 450, tone.frequency);
        loop(noise.pink)
          .connect(filter('bandpass', 2500, 0.4))
          .connect(level(0.04))
          .connect(output);
        break;
      }
      case 'forest': {
        // Light wind through leaves and an occasional distant bird.
        const wind = level(0.25);
        loop(noise.pink).connect(filter('lowpass', 1100)).connect(wind).connect(output);
        lfo(0.07, 0.12, wind.gain);
        const chirp = () => {
          birdCall(context, output);
          timer = setTimeout(chirp, 3500 + Math.random() * 7000);
        };
        timer = setTimeout(chirp, 1500);
        break;
      }
    }

    return {
      output,
      stop: () => {
        clearTimeout(timer);
        const at = context.currentTime;
        output.gain.cancelScheduledValues(at);
        output.gain.setValueAtTime(output.gain.value, at);
        output.gain.linearRampToValueAtTime(0, at + FADE_S);
        sources.forEach((source) => source.stop(at + FADE_S + 0.05));
        setTimeout(() => output.disconnect(), (FADE_S + 0.1) * 1000);
      },
    };
  }
}

/** A short two-to-four note whistle, high and quiet, panned at random. */
function birdCall(context: AudioContext, output: AudioNode): void {
  const pan = context.createStereoPanner();
  pan.pan.value = Math.random() * 1.6 - 0.8;
  pan.connect(output);
  const base = 2600 + Math.random() * 1400;
  const notes = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < notes; i++) {
    const at = context.currentTime + i * 0.16;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.setValueAtTime(base, at);
    oscillator.frequency.exponentialRampToValueAtTime(base * 1.35, at + 0.09);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.035, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    oscillator.connect(gain).connect(pan);
    oscillator.start(at);
    oscillator.stop(at + 0.13);
  }
  setTimeout(() => pan.disconnect(), notes * 160 + 300);
}

/**
 * Five-second stereo loops of white, pink (Paul Kellet's filter) and brown noise. Each is generated
 * slightly longer and its tail crossfaded into its start, so the loop point has no click.
 */
function createNoise(context: AudioContext): Record<'white' | 'pink' | 'brown', AudioBuffer> {
  const length = context.sampleRate * 5;
  const overlap = Math.round(context.sampleRate * 0.25);
  const make = (fill: (data: Float32Array) => void) => {
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const raw = new Float32Array(length + overlap);
      fill(raw);
      const data = buffer.getChannelData(channel);
      data.set(raw.subarray(0, length));
      for (let i = 0; i < overlap; i++) {
        const t = i / overlap;
        data[i] = raw[i] * t + raw[length + i] * (1 - t);
      }
    }
    return buffer;
  };
  return {
    white: make((data) => {
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }),
    pink: make((data) => {
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }),
    brown: make((data) => {
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 3.5;
      }
    }),
  };
}

function clampVolume(volume: number): number {
  return Math.round(Math.min(100, Math.max(0, volume)));
}

function parseAmbient(raw: unknown): AmbientSettings | null {
  if (!isRecord(raw)) return null;
  return {
    sound: oneOf(raw['sound'], AMBIENT_SOUNDS) ? raw['sound'] : DEFAULT_AMBIENT.sound,
    volume: isFiniteNumber(raw['volume']) ? clampVolume(raw['volume']) : DEFAULT_AMBIENT.volume,
  };
}
