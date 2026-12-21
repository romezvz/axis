import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Icon } from '../core/icon';
import { ImmersiveService } from '../core/immersive.service';
import { LanguageService } from '../core/language.service';
import { FOCUS_PATH } from '../core/navigation';
import { Brand } from './brand';
import { LanguageMenu } from './language-menu';
import { ThemeToggle } from './theme-toggle';

/** Brand, language, theme and immersive mode. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, Icon, Brand, LanguageMenu, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <header class="px-gutter py-4 md:px-8">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <a
          [routerLink]="focusPath"
          [attr.aria-label]="t.header.home"
          class="focus-ring flex min-h-11 shrink-0 items-center rounded-sm"
        >
          <app-brand />
        </a>

        <div class="-mr-3 flex shrink-0 items-center">
          <app-language-menu />
          <app-theme-toggle />
          <button
            type="button"
            (click)="enterImmersive()"
            [attr.aria-label]="t.header.immersive"
            [title]="t.header.immersive"
            class="header-button"
          >
            <svg appIcon="maximize-2" class="size-5"></svg>
          </button>
        </div>
      </div>
    </header>
  `,
})
export class SiteHeader {
  private readonly router = inject(Router);
  private readonly immersive = inject(ImmersiveService);
  protected readonly i18n = inject(LanguageService);
  protected readonly focusPath = FOCUS_PATH;

  /** Immersive mode belongs to the Focus page: go there first from anywhere else. */
  protected async enterImmersive(): Promise<void> {
    if (this.router.url !== FOCUS_PATH) await this.router.navigateByUrl(FOCUS_PATH);
    this.immersive.enter();
  }
}
