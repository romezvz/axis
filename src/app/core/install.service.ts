import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

/** Chromium's install event (not in the DOM typings). */
interface InstallEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** How this device installs the app: the browser's own dialog, the iOS share sheet, or not at all. */
export type InstallMethod = 'prompt' | 'ios' | null;

/** iPhone and iPad (which presents itself as a Mac), except where the home screen is out of reach. */
export function isIos(userAgent: string, touchPoints: number): boolean {
  const ios =
    /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1);
  return ios && !/Instagram|FBAN|FBAV/.test(userAgent);
}

/** Opened from its icon rather than in a browser tab. */
export function runsInstalled(view: Window | null): boolean {
  const standalone = (view?.navigator as { standalone?: boolean } | undefined)?.standalone;
  return standalone === true || (view?.matchMedia?.('(display-mode: standalone)').matches ?? false);
}

/**
 * Installing the app on phones and tablets, only when the person asks for it. The same file in
 * PROOF, AXIS and LORE. index.html keeps the browser's offer, which may come before the app starts.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly view = inject(DOCUMENT).defaultView as
    (Window & { installEvent?: InstallEvent }) | null;
  private readonly offer = signal(this.view?.installEvent ?? null);
  private readonly installed = signal(runsInstalled(this.view));
  private readonly touch = this.view?.matchMedia?.('(pointer: coarse)').matches ?? false;
  private readonly ios = isIos(
    this.view?.navigator.userAgent ?? '',
    this.view?.navigator.maxTouchPoints ?? 0,
  );

  readonly method = computed<InstallMethod>(() => {
    if (this.installed()) return null;
    if (this.ios) return 'ios';
    return this.touch && this.offer() ? 'prompt' : null;
  });

  constructor() {
    const onOffer = (event: Event) => {
      event.preventDefault();
      this.offer.set(event as InstallEvent);
    };
    const onInstalled = () => this.installed.set(true);
    this.view?.addEventListener('beforeinstallprompt', onOffer);
    this.view?.addEventListener('appinstalled', onInstalled);
    inject(DestroyRef).onDestroy(() => {
      this.view?.removeEventListener('beforeinstallprompt', onOffer);
      this.view?.removeEventListener('appinstalled', onInstalled);
    });
  }

  /** Opens the browser's dialog. Each offer works once; the browser sends another if it is declined. */
  async prompt(): Promise<void> {
    const event = this.offer();
    if (!event) return;
    this.offer.set(null);
    if (this.view) delete this.view.installEvent;
    await event.prompt();
    if ((await event.userChoice).outcome === 'accepted') this.installed.set(true);
  }
}
