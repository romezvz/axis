import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

/** Chromium's install prompt event (not in the DOM typings). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * PWA install action. Browsers that fire `beforeinstallprompt` (Chromium) get a button. Safari on
 * iPhone and iPad never offers one, so there Settings explains "Share → Add to Home Screen".
 * Nothing shows once AXIS runs as an installed app.
 * Created at startup so the early event is not missed.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private prompt: BeforeInstallPromptEvent | null = null;

  readonly available = signal(false);
  /** Running as an installed app (home screen or desktop window). */
  readonly installed = signal(false);
  /** iPhone or iPad in the browser: installation only through the Share menu. */
  readonly iosHint = computed(() => this.ios && !this.installed());
  private readonly ios: boolean;

  constructor() {
    const view = inject(DOCUMENT).defaultView;
    const agent = view?.navigator.userAgent ?? '';
    // iPadOS reports itself as a Mac; touch support tells them apart.
    this.ios =
      /iPhone|iPad|iPod/.test(agent) ||
      (agent.includes('Macintosh') && (view?.navigator.maxTouchPoints ?? 0) > 1);
    const standalone = view?.matchMedia?.('(display-mode: standalone)');
    const iosStandalone = (view?.navigator as { standalone?: boolean } | undefined)?.standalone;
    this.installed.set(Boolean(standalone?.matches || iosStandalone));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      this.prompt = event as BeforeInstallPromptEvent;
      this.available.set(true);
    };
    const onInstalled = () => {
      this.prompt = null;
      this.available.set(false);
      this.installed.set(true);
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
