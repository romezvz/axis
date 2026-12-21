import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';

/**
 * Unknown address: AXIS's own 404, with the empty-state layout of History and a way back to Focus
 * (as PROOF's 404 page). Workers answer every path with the app, so this view asks search engines
 * not to index it.
 */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  template: `
    @let n = i18n.t().notFound;
    <section
      class="flex flex-1 flex-col items-center justify-center gap-3 px-gutter py-12 text-center"
    >
      <span
        class="flex size-12 items-center justify-center rounded border border-border bg-surface text-secondary"
      >
        <svg appIcon="target" class="size-5"></svg>
      </span>
      <p class="mt-3 text-label-sm text-secondary">404</p>
      <h1 class="text-headline-lg">{{ n.title }}</h1>
      <p class="max-w-sm text-balance text-body-md text-secondary">{{ n.body }}</p>
      <a routerLink="/focus" class="btn-primary mt-2">{{ n.back }}</a>
    </section>
  `,
})
export class NotFoundPage {
  protected readonly i18n = inject(LanguageService);

  constructor() {
    const meta = inject(Meta);
    meta.addTag({ name: 'robots', content: 'noindex' });
    inject(DestroyRef).onDestroy(() => meta.removeTag('name="robots"'));
  }
}
