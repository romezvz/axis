import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { NAV_ITEMS } from '../core/navigation';

/** Mobile primary navigation, pinned to the bottom of the viewport above the safe area. */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <nav
      [attr.aria-label]="t.header.primaryNav"
      class="border-t border-border bg-background px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2"
    >
      <ul class="grid grid-cols-3 gap-2">
        @for (item of items; track item.path) {
          <li>
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.exact }"
              ariaCurrentWhenActive="page"
              class="focus-ring flex min-h-11 flex-col items-center justify-center gap-1 rounded-sm py-2 text-label-sm text-secondary transition-colors duration-state-change ease-state-change aria-[current=page]:text-on-surface"
            >
              <svg [appIcon]="item.icon" class="size-4"></svg>
              {{ t.nav[item.label] }}
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class BottomNav {
  protected readonly i18n = inject(LanguageService);
  protected readonly items = NAV_ITEMS;
}
