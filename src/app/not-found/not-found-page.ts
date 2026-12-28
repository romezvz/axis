import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../core/language.service';
import { Dial } from '../ui/dial';

/**
 * Unknown address: AXIS's own 404, with a way back to Focus
 * (as PROOF's 404 page). Workers answer every path with the app, so this view asks search engines
 * not to index it.
 */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, Dial],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  template: `
    @let n = i18n.t().notFound;
    <section
      class="flex flex-1 flex-col items-center justify-center px-gutter py-6 text-center [--dial:clamp(120px,min(60vw,100svh-430px),300px)] flat:py-0 flat:[--dial:96px]"
    >
      <!-- A dial with nothing to count: it is the page that is missing. -->
      <app-dial aria-hidden="true" [minutes]="0" look="dots" clock="404" tone="paused" />
      <h1
        class="mt-7 text-balance text-[clamp(27px,8vw,34px)] font-medium leading-[1.12] tracking-[-0.035em] md:text-[42px] flat:!mt-2 flat:!text-[24px]"
      >
        {{ n.title }}
      </h1>
      <p class="mt-3 max-w-sm text-balance text-body-lg text-secondary flat:!mt-1 flat:max-w-none">
        {{ n.body }}
      </p>
      <a routerLink="/focus" class="btn-primary mt-7 min-h-[52px] px-10 flat:!mt-3">{{ n.back }}</a>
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
