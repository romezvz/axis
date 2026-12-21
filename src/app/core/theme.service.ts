import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { STORAGE_PREFIX, browserStorage } from './storage';

export type ThemePreference = 'light' | 'dark' | 'system';

/** Plain string (not JSON), also read by the inline script in index.html. */
export const THEME_STORAGE_KEY = `${STORAGE_PREFIX}theme`;
const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** Browser UI colour per theme (`background` token). */
const THEME_COLOR = { light: '#F5F7FA', dark: '#0B0E13' } as const;

/**
 * Light, dark or system theme via the `dark` class on <html> (Tailwind `darkMode: 'class'`).
 * System by default. The inline script in index.html applies the saved choice before first paint;
 * this service keeps it in sync, follows system changes and saves explicit choices.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = browserStorage(this.document.defaultView);
  private readonly media = this.document.defaultView?.matchMedia?.(DARK_QUERY);
  private readonly systemDark = signal(this.media?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.readPreference());
  readonly dark = computed(() => {
    const preference = this.preference();
    return preference === 'dark' || (preference === 'system' && this.systemDark());
  });

  constructor() {
    const onSystemChange = (event: MediaQueryListEvent) => this.systemDark.set(event.matches);
    this.media?.addEventListener('change', onSystemChange);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener('change', onSystemChange));

    effect(() => {
      const dark = this.dark();
      this.document.documentElement.classList.toggle('dark', dark);
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light);
    });
  }

  setPreference(preference: ThemePreference): void {
    this.preference.set(preference);
    try {
      this.storage?.setItem(THEME_STORAGE_KEY, preference);
    } catch {
      // Storage unavailable (blocked or private mode): the choice lasts for this page view only.
    }
  }

  /** Back to following the system, with nothing saved. */
  reset(): void {
    this.preference.set('system');
    try {
      this.storage?.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Blocked: nothing was saved.
    }
  }

  /** Header toggle: switches to the opposite of what is on screen, as an explicit choice. */
  toggle(): void {
    this.setPreference(this.dark() ? 'light' : 'dark');
  }

  private readPreference(): ThemePreference {
    try {
      const saved = this.storage?.getItem(THEME_STORAGE_KEY);
      return THEME_PREFERENCES.find((preference) => preference === saved) ?? 'system';
    } catch {
      return 'system';
    }
  }
}
