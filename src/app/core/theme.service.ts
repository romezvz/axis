import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { STORAGE_PREFIX, browserStorage } from './storage';

/** Plain string (not JSON), also read by the inline script in index.html. */
export const THEME_STORAGE_KEY = `${STORAGE_PREFIX}theme`;
/** Browser UI colour per theme (`background` token). */
const THEME_COLOR = { light: '#F5F7FA', dark: '#0B0E13' } as const;

/**
 * Light or dark theme via the `dark` class on <html> (Tailwind `darkMode: 'class'`).
 * Light by default, whatever the system uses, as in PROOF and LORE (Jose, 2026-12-22). The inline script in index.html
 * applies a saved choice before first paint; this service keeps it in sync and saves changes.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = browserStorage(this.document.defaultView);

  readonly dark = signal(this.readDark());

  constructor() {
    effect(() => {
      const dark = this.dark();
      this.document.documentElement.classList.toggle('dark', dark);
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
    });
    // Back may restore this page frozen, before a change made in the landing or the app.
    this.document.defaultView?.addEventListener('pageshow', (event) => {
      if (event.persisted) this.dark.set(this.readDark());
    });
  }

  toggle(): void {
    this.dark.update((dark) => !dark);
    try {
      this.storage?.setItem(THEME_STORAGE_KEY, this.dark() ? 'dark' : 'light');
    } catch {
      // Storage unavailable (blocked or private mode): the choice lasts for this page view only.
    }
  }

  private readDark(): boolean {
    try {
      return this.storage?.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  }
}
