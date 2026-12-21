import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { FOCUS_PATH } from '../core/navigation';
import { Brand } from '../ui/brand';
import { LanguageMenu } from '../ui/language-menu';
import { ThemeToggle } from '../ui/theme-toggle';
import { LivingTimer } from './living-timer';

/**
 * Home page: the timer, one line and the way in. The header sits exactly where the app's does.
 * The link to the app is a full page load: the landing runs without the router (see main.ts).
 *
 * `--size`, the timer's diameter, is what the screen has left once everything else is placed (392px),
 * in `svh` so it does not change while a mobile browser hides its toolbar.
 */
@Component({
  selector: 'app-root',
  imports: [Icon, Brand, LanguageMenu, ThemeToggle, LivingTimer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-svh flex-col pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] [--size:clamp(176px,min(78vw,100svh-392px),480px)] lg:[--size:clamp(176px,100svh-402px,480px)]',
  },
  template: `
    @let t = i18n.t();
    @let l = t.landing;
    <header class="px-5 py-4 md:px-6 lg:px-8">
      <div class="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <app-brand role="img" aria-label="AXIS" />
        <div class="-mr-3 flex shrink-0 items-center">
          <a href="https://romezvz.com" class="btn-quiet mr-2 hidden lg:inline-flex">{{
            l.signature
          }}</a>
          <app-language-menu />
          <app-theme-toggle />
        </div>
      </div>
    </header>

    <main
      class="flex flex-1 flex-col items-center justify-center px-5 py-4 text-center lg:pb-[clamp(24px,6svh,64px)]"
    >
      <app-living-timer />
      <h1
        class="mt-[clamp(24px,4.5svh,40px)] text-balance text-[clamp(25px,8vw,28px)] font-medium leading-tight tracking-tight md:text-[32px] lg:text-[40px]"
      >
        {{ t.tagline }}
      </h1>
      <p class="mt-2 text-balance text-body-lg text-secondary">{{ l.description }}</p>
      <a
        [href]="focusPath"
        class="btn-primary mt-[clamp(24px,3.6svh,32px)] min-h-[52px] w-full max-w-sm px-10 md:w-auto"
      >
        {{ t.history.startFocusing }}<svg appIcon="arrow-right" class="size-4"></svg>
      </a>
      <p class="mt-3 text-body-sm text-secondary">{{ l.free }}</p>
    </main>

    <footer class="flex justify-center pb-2 lg:hidden">
      <a href="https://romezvz.com" class="btn-quiet text-body-sm">{{ l.signature }}</a>
    </footer>
  `,
})
export class Landing {
  protected readonly i18n = inject(LanguageService);
  protected readonly focusPath = FOCUS_PATH;

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(this.i18n.t().titles.focus));
  }
}
