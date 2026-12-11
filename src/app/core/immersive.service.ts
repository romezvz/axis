import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * Immersive mode: the same session without navigation or secondary UI. Also asks the browser for
 * fullscreen where it is supported; leaving fullscreen (Esc, system gesture) leaves immersive mode.
 */
@Injectable({ providedIn: 'root' })
export class ImmersiveService {
  private readonly document = inject(DOCUMENT);
  private fullscreenRequested = false;

  readonly active = signal(false);

  constructor() {
    const onFullscreenChange = () => {
      if (!this.document.fullscreenElement && this.fullscreenRequested) {
        this.fullscreenRequested = false;
        this.active.set(false);
      }
    };
    this.document.addEventListener('fullscreenchange', onFullscreenChange);
    inject(DestroyRef).onDestroy(() =>
      this.document.removeEventListener('fullscreenchange', onFullscreenChange),
    );
  }

  enter(): void {
    this.active.set(true);
    const root = this.document.documentElement;
    if (this.document.fullscreenEnabled && !this.document.fullscreenElement) {
      root
        .requestFullscreen?.()
        .then(() => (this.fullscreenRequested = true))
        .catch(() => undefined);
    }
  }

  exit(): void {
    this.active.set(false);
    if (this.document.fullscreenElement) {
      this.fullscreenRequested = false;
      void this.document.exitFullscreen().catch(() => undefined);
    }
  }
}
