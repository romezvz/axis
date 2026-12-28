import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject } from '@angular/core';
import { FocusSessionService } from '../focus/focus-session.service';

/**
 * Keeps a phone or tablet awake while the clock runs: once it sleeps, the sound and the end of the
 * session may not arrive. Computers are left to their own settings. The browser drops the lock when
 * AXIS is hidden, so it is asked for again on return; it may refuse (low battery), and that is fine.
 */
@Injectable({ providedIn: 'root' })
export class WakeLockService {
  private readonly document = inject(DOCUMENT);
  private readonly focus = inject(FocusSessionService);
  private readonly running = computed(() => this.focus.session()?.status === 'active');
  private lock: WakeLockSentinel | null = null;

  constructor() {
    const view = this.document.defaultView;
    const api = view?.navigator.wakeLock;
    if (!api || !view.matchMedia?.('(pointer: coarse)').matches) return;

    const update = async () => {
      const wanted = () => this.running() && this.document.visibilityState === 'visible';
      if (!wanted()) {
        const lock = this.lock;
        this.lock = null;
        await lock?.release().catch(() => undefined);
        return;
      }
      if (this.lock && !this.lock.released) return;
      const lock = await api.request('screen').catch(() => null);
      // The session may have stopped, or another request won, while the browser answered.
      if (!wanted() || (this.lock && !this.lock.released)) await lock?.release();
      else this.lock = lock;
    };
    effect(() => {
      this.running();
      void update();
    });
    const onVisibility = () => void update();
    this.document.addEventListener('visibilitychange', onVisibility);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibility);
      void this.lock?.release();
    });
  }
}
