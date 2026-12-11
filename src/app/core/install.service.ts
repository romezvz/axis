import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** Chromium's install prompt event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * PWA install action. Only browsers that fire `beforeinstallprompt` (Chromium) offer it; elsewhere
 * the button stays hidden and the browser's own menu remains the way to install.
 * Created at startup so the early event is not missed.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private prompt: BeforeInstallPromptEvent | null = null;

  readonly available = signal(false);

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const onPrompt = (event: Event) => {
      event.preventDefault();
      this.prompt = event as BeforeInstallPromptEvent;
      this.available.set(true);
    };
    const onInstalled = () => {
      this.prompt = null;
      this.available.set(false);
    };
    view?.addEventListener('beforeinstallprompt', onPrompt);
    view?.addEventListener('appinstalled', onInstalled);
    inject(DestroyRef).onDestroy(() => {
      view?.removeEventListener('beforeinstallprompt', onPrompt);
      view?.removeEventListener('appinstalled', onInstalled);
    });
  }

  async install(): Promise<void> {
    if (!this.prompt) return;
    await this.prompt.prompt();
    const { outcome } = await this.prompt.userChoice;
    if (outcome === 'accepted') {
      this.prompt = null;
      this.available.set(false);
    }
  }
}
