import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../core/icon';
import { ImmersiveService } from '../core/immersive.service';
import { LanguageService } from '../core/language.service';
import { NAV_ITEMS } from '../core/navigation';
import { ThemeService } from '../core/theme.service';
import { LanguageMenu } from './language-menu';

/** Brand, primary navigation (tablet and desktop only), language, theme and immersive mode. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, Icon, LanguageMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <header class="border-b border-border px-5 py-4 md:px-6 lg:px-8">
      <div class="mx-auto flex max-w-5xl items-center justify-between gap-4 md:gap-6">
        <a
          routerLink="/"
          [attr.aria-label]="t.header.home"
          class="focus-ring flex min-h-11 shrink-0 items-center gap-2 rounded-sm md:min-h-10 md:gap-3"
        >
          <img
            src="/assets/axis-symbol-light.svg"
            alt=""
            width="24"
            height="24"
            class="size-6 rounded-sm dark:hidden"
          />
          <img
            src="/assets/axis-symbol-dark.svg"
            alt=""
            width="24"
            height="24"
            class="hidden size-6 rounded-sm dark:block"
          />
          <img
            src="/assets/axis-wordmark.svg"
            alt=""
            width="44"
            height="16"
            class="h-4 w-auto dark:hidden"
          />
          <img
            src="/assets/axis-wordmark-inverted.svg"
            alt=""
            width="44"
            height="16"
            class="hidden h-4 w-auto dark:block"
          />
        </a>

        <nav [attr.aria-label]="t.header.primaryNav" class="hidden md:block">
          <ul class="flex items-center gap-1">
            @for (item of items; track item.path) {
              <li>
                <a
                  [routerLink]="item.path"
                  routerLinkActive="active"
                  [routerLinkActiveOptions]="{ exact: item.exact }"
                  ariaCurrentWhenActive="page"
                  class="focus-ring inline-flex min-h-10 items-center gap-2 rounded-sm border border-transparent px-3 text-label-md text-secondary transition-colors duration-state-change ease-state-change hover:text-on-surface aria-[current=page]:border-border aria-[current=page]:bg-surface aria-[current=page]:text-on-surface"
                >
                  <svg [appIcon]="item.icon" class="size-4"></svg>
                  {{ t.nav[item.label] }}
                </a>
              </li>
            }
          </ul>
        </nav>

        <div class="flex shrink-0 items-center gap-2">
          <app-language-menu />
          <button
            type="button"
            (click)="theme.toggle()"
            [attr.aria-label]="theme.dark() ? t.header.toLight : t.header.toDark"
            [title]="theme.dark() ? t.header.toLight : t.header.toDark"
            class="icon-button"
          >
            <svg [appIcon]="theme.dark() ? 'sun' : 'moon'" class="size-4"></svg>
          </button>
          <button
            type="button"
            (click)="enterImmersive()"
            [attr.aria-label]="t.header.immersive"
            [title]="t.header.immersive"
            class="icon-button"
          >
            <svg appIcon="maximize-2" class="size-4"></svg>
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
  protected readonly theme = inject(ThemeService);
  protected readonly items = NAV_ITEMS;

  /** Immersive mode belongs to the Focus page: go there first from History or Settings. */
  protected async enterImmersive(): Promise<void> {
    if (this.router.url !== '/') await this.router.navigateByUrl('/');
    this.immersive.enter();
  }
}
