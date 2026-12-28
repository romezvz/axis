import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { FOCUS_PATH } from '../core/navigation';
import { Brand } from '../ui/brand';
import { LanguageMenu } from '../ui/language-menu';
import { ThemeToggle } from '../ui/theme-toggle';
import { TaskRow } from './task-row';

/**
 * Home page: a row of tasks with their time, one line and the way in. The header sits exactly where
 * the app's does. The link to the app is a full page load: the landing runs without the router (see
 * main.ts).
 *
 * `--dial`, the dials' diameter, is what the screen has left once everything else is placed, in
 * `svh` so it does not change while a mobile browser hides its toolbar.
 */
@Component({
  selector: 'app-root',
  imports: [Icon, Brand, LanguageMenu, ThemeToggle, TaskRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-h-svh flex-col overflow-x-clip pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] [--dial:clamp(140px,min(70vw,100svh-444px),520px)] [--gap:clamp(12px,2.8svh,28px)] [--pitch:calc(var(--dial)*1.08)] lg:[--dial:clamp(180px,min(34vw,100svh-392px),560px)] lg:[--pitch:calc(var(--dial)*1.2)] flat:![--dial:min(100svh-198px,34vw)]',
  },
  template: `
    @let t = i18n.t();
    @let l = t.landing;
    <header class="px-[clamp(16px,20vw-48px,24px)] py-4 md:px-8">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <app-brand role="img" aria-label="AXIS" />
        <div class="-mr-3 flex shrink-0 items-center">
          <app-language-menu />
          <app-theme-toggle />
        </div>
      </div>
    </header>

    <main
      class="flex flex-1 flex-col justify-center gap-[clamp(20px,4.4svh,52px)] flat:grid flat:grid-cols-2 flat:items-center flat:gap-0"
    >
      <app-task-row />
      <div
        class="mx-auto flex w-full max-w-6xl flex-col gap-[clamp(16px,2.8svh,24px)] px-[clamp(16px,20vw-48px,24px)] md:max-lg:items-center md:max-lg:text-center md:px-8 lg:flex-row lg:[align-items:last_baseline] lg:justify-between xl:px-0 flat:!flex-col flat:!items-start flat:!gap-4 flat:!text-left"
      >
        <div>
          <h1
            class="text-balance text-[clamp(28px,9vw,40px)] font-medium leading-[1.05] tracking-[-0.04em] md:text-[48px] lg:text-[clamp(52px,5vw,72px)] flat:!text-[32px]"
          >
            {{ t.tagline }}
          </h1>
          <p class="mt-2.5 text-balance text-body-lg text-secondary lg:mt-3 lg:text-[18px]">
            {{ l.description }}
          </p>
        </div>
        <div class="flex shrink-0 flex-col gap-2.5 md:max-lg:items-center">
          <a
            [href]="focusPath"
            class="btn-primary min-h-[52px] w-full whitespace-nowrap px-10 md:w-auto"
          >
            {{ l.cta }}<svg appIcon="arrow-right" class="size-4"></svg>
          </a>
          <p class="text-center text-body-sm text-secondary">{{ l.free }}</p>
        </div>
      </div>
    </main>

    <footer class="flex justify-center pb-3 pt-[clamp(4px,1.6svh,16px)]">
      <a href="https://romezvz.com" target="_blank" rel="noopener" class="btn-quiet"
        >{{ l.signature }}<span class="sr-only"> {{ l.newTab }}</span></a
      >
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
