import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

/**
 * One shared AudioContext for the completion tone and the ambient sounds. Browsers only let audio
 * start after a user gesture, so `unlock()` is called from clicks (start, resume, choosing a sound).
 */
@Injectable({ providedIn: 'root' })
export class AudioService {
  private readonly view = inject(DOCUMENT).defaultView;
  private context: AudioContext | null = null;

  /** The context, created on first use; null where Web Audio is unavailable. */
  get(): AudioContext | null {
    if (!this.context && this.view && 'AudioContext' in this.view) {
      this.context = new AudioContext();
    }
    return this.context;
  }

  /** The context if it already exists. Creating one costs a few hundred ms on slow phones. */
  existing(): AudioContext | null {
    return this.context;
  }

  unlock(): void {
    const context = this.get();
    if (context?.state === 'suspended') void context.resume().catch(() => undefined);
  }

  /** Plays the completion tone on demand (Settings), waiting for the audio to unlock first. */
  async preview(): Promise<void> {
    await this.get()
      ?.resume()
      .catch(() => undefined);
    this.chime();
  }

  /** Completion tone: two soft sine notes, about 0.8 s. */
  chime(): void {
    const context = this.get();
    if (!context || context.state !== 'running') return;
    const start = context.currentTime + 0.02;
    [659.25, 987.77].forEach((frequency, index) => {
      const at = start + index * 0.18;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.18, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.65);
    });
  }
}
