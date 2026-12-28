import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AudioService } from '../core/audio.service';
import { isFiniteNumber, isRecord, oneOf, storedSignal } from '../core/storage';
import { FocusSessionService } from '../focus/focus-session.service';
import { Buffers, SOUNDS, SOUND_GROUPS, SoundId, Voice, startVoice } from './synth';

export const AMBIENT_SOUNDS = [
  'off',
  ...SOUND_GROUPS.music,
  ...SOUND_GROUPS.nature,
  ...SOUND_GROUPS.noise,
] as const;
export type AmbientSound = 'off' | SoundId;

export interface AmbientSettings {
  readonly sound: AmbientSound;
  /** 0 to 100. */
  readonly volume: number;
}

const DEFAULT_AMBIENT: AmbientSettings = { sound: 'lofi', volume: 60 };

/**
 * Ambient sounds and generative music, synthesised with the Web Audio API (see `synth/`): nothing
 * to download or license, and they work offline. The chosen sound (Lofi until one is chosen, Jose,
 * 2026-12-27) plays while the clock runs: it starts with the session or break, and stops on pause
 * and at the end. Choosing one with the clock stopped plays it until the panel closes, to hear it. Sound and volume
 * are remembered; after a reload mid-session the sound waits for the first interaction, because
 * browsers block audio until then.
 */
@Injectable({ providedIn: 'root' })
export class AmbientService {
  private readonly audio = inject(AudioService);
  private readonly document = inject(DOCUMENT);
  private readonly focus = inject(FocusSessionService);
  private readonly store = storedSignal<AmbientSettings>(
    'ambient',
    () => DEFAULT_AMBIENT,
    parseAmbient,
  );
  private master: GainNode | null = null;
  private voice: Voice | null = null;
  private playing: AmbientSound = 'off';
  private buffers: Buffers | null = null;

  readonly settings = this.store.value;
  private readonly running = computed(() => this.focus.session()?.status === 'active');
  /** A sound being tried with the clock stopped, until the panel closes or the clock moves. */
  private readonly preview = signal(false);
  /** What should be heard now. */
  private readonly audible = computed<AmbientSound>(() =>
    this.running() || this.preview() ? this.settings().sound : 'off',
  );
  /** True while a saved sound waits for the first interaction to start. */
  readonly waiting = signal(false);

  constructor() {
    effect(() => {
      const sound = this.audible();
      const { volume } = this.settings();
      untracked(() => this.apply(sound, volume));
    });
    effect(() => {
      this.running();
      untracked(() => this.preview.set(false));
    });

    const onGesture = () => {
      if (!this.waiting()) return;
      this.audio.unlock();
      this.apply(this.audible(), this.settings().volume);
    };
    this.document.addEventListener('pointerdown', onGesture, true);
    this.document.addEventListener('keydown', onGesture, true);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('pointerdown', onGesture, true);
      this.document.removeEventListener('keydown', onGesture, true);
      this.voice?.stop();
    });
  }

  /** Whether something is meant to be heard now. */
  readonly sounding = computed(() => this.audible() !== 'off');

  /** The panel closed: a sound being tried out stops; a session's sound goes on. */
  stopPreview(): void {
    this.preview.set(false);
  }

  select(sound: AmbientSound): void {
    this.audio.unlock();
    this.preview.set(!this.running());
    this.store.update((settings) => ({ ...settings, sound }));
  }

  setVolume(volume: number): void {
    this.store.update((settings) => ({ ...settings, volume: clampVolume(volume) }));
  }

  reset(): void {
    this.store.reset();
  }

  private apply(sound: AmbientSound, volume: number): void {
    // With nothing to play, never create the audio context just to keep it silent (startup cost).
    const context = sound === 'off' ? this.audio.existing() : this.audio.get();
    if (!context) return;
    if (sound !== 'off' && context.state !== 'running') {
      this.waiting.set(true);
      context.onstatechange = () => {
        if (context.state === 'running' && this.waiting()) {
          this.apply(this.audible(), this.settings().volume);
        }
      };
      return;
    }
    this.waiting.set(false);

    if (!this.master) {
      // Volume, then a limiter so no sound or volume setting can clip.
      this.master = context.createGain();
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -6;
      limiter.knee.value = 3;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      this.master.connect(limiter).connect(context.destination);
    }
    // Perceived loudness grows roughly with the square of the gain.
    this.master.gain.setTargetAtTime((volume / 100) ** 2, context.currentTime, 0.05);

    if (sound === this.playing) return;
    this.playing = sound;
    this.voice?.stop();
    if (sound === 'off') {
      this.voice = null;
    } else {
      const { build, trim } = SOUNDS[sound];
      this.voice = startVoice(context, (this.buffers ??= new Buffers(context)), build, trim);
    }
    this.voice?.output.connect(this.master);
  }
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
