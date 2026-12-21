import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { ThemeService } from '../core/theme.service';

/** Sun/moon button: switches to the opposite of the theme on screen. */
@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @let label = theme.dark() ? i18n.t().header.toLight : i18n.t().header.toDark;
    <button
      type="button"
      (click)="theme.toggle()"
      [attr.aria-label]="label"
      [title]="label"
      class="header-button"
    >
      <svg [appIcon]="theme.dark() ? 'sun' : 'moon'" class="size-5"></svg>
    </button>
  `,
})
export class ThemeToggle {
  protected readonly i18n = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
}
