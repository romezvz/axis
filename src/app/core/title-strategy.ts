import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { FocusSessionService } from '../focus/focus-session.service';
import { Dictionary } from './i18n';
import { LanguageService } from './language.service';

export type TitleKey = keyof Dictionary['titles'];

/**
 * Tab title from the route's `title` key, in the current language. While a session or break runs,
 * the title shows its readout instead (`18:42 · AXIS`), so the timer is visible from other tabs.
 */
@Injectable({ providedIn: 'root' })
export class AxisTitleStrategy extends TitleStrategy {
  private readonly key = signal<TitleKey>('focus');

  constructor() {
    super();
    const title = inject(Title);
    const i18n = inject(LanguageService);
    const focus = inject(FocusSessionService);
    effect(() => {
      const clock = focus.titleClock();
      title.setTitle(clock ? `${clock} · AXIS` : i18n.t().titles[this.key()]);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.key.set((this.buildTitle(snapshot) as TitleKey | undefined) ?? 'focus');
  }
}
