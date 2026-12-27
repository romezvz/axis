import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { DICTIONARIES, LANGS, LOCALES, Lang } from './i18n';
import { STORAGE_PREFIX, browserStorage, oneOf } from './storage';

/** Plain string (not JSON), also read by the inline script in index.html. */
export const LANG_STORAGE_KEY = `${STORAGE_PREFIX}lang`;

/**
 * Interface language: Spanish by default (Jose, 2026-12-27), English and Catalan on request. The choice is saved and
 * applies instantly, without a reload, so a running session is never interrupted.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = browserStorage(this.document.defaultView);

  readonly lang = signal<Lang>(this.saved());
  readonly t = computed(() => DICTIONARIES[this.lang()]);
  readonly locale = computed(() => LOCALES[this.lang()]);

  constructor() {
    effect(() => this.document.documentElement.setAttribute('lang', this.lang()));
    // The landing and the app are separate pages: Back may restore one frozen, before a change made in the other.
    this.document.defaultView?.addEventListener('pageshow', (event) => {
      if (event.persisted) this.lang.set(this.saved());
    });
  }

  set(lang: Lang): void {
    this.lang.set(lang);
    try {
      this.storage?.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Blocked: the choice lasts for this page view.
    }
  }

  private saved(): Lang {
    try {
      const value = this.storage?.getItem(LANG_STORAGE_KEY);
      return oneOf(value, LANGS) ? value : 'es';
    } catch {
      return 'es';
    }
  }
}
