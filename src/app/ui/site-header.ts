import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../core/icon';
import { ImmersiveService } from '../core/immersive.service';
import { LanguageService } from '../core/language.service';
import { FOCUS_PATH, NAV_ITEMS } from '../core/navigation';
import { Brand } from './brand';
import { LanguageMenu } from './language-menu';
import { ThemeToggle } from './theme-toggle';

/** Brand, primary navigation (tablet and desktop only), language, theme and immersive mode. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, Icon, Brand, LanguageMenu, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <header class="border-b border-border px-gutter py-4 md:px-8">
      <div
        class="mx-auto flex max-w-6xl items-center justify-between gap-4 md:grid md:grid-cols-[1fr_auto_1fr]"
      >
        <a
          [routerLink]="focusPath"
          [attr.aria-label]="t.header.home"
          class="focus-ring flex min-h-11 shrink-0 items-center justify-self-start rounded-sm"
        >
          <app-brand />
        </a>

        <nav [attr.aria-label]="t.header.primaryNav" class="hidden md:block">
          <ul class="flex items-center gap-1">
            @for (item of items; track item.path) {
              <li>
                <a
                  [routerLink]="item.path"
                  routerLinkActive="active"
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

        <div class="-mr-3 flex shrink-0 items-center justify-self-end">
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
  protected readonly items = NAV_ITEMS;

  /** Immersive mode belongs to the Focus page: go there first from History or Settings. */
  protected async enterImmersive(): Promise<void> {
    if (this.router.url !== FOCUS_PATH) await this.router.navigateByUrl(FOCUS_PATH);
    this.immersive.enter();
  }
}
