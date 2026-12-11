import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { formatDuration } from '../core/format';
import { LanguageService } from '../core/language.service';
import { HistoryService } from '../history/history.service';

/** Discreet status bar on tablet and desktop: today's focus and the tagline. */
@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    @let today = history.today();
    <footer class="border-t border-border px-6 py-4 lg:px-8">
      <div
        class="mx-auto flex max-w-5xl items-center justify-between gap-4 text-body-sm text-secondary"
      >
        <p class="tabular-nums">
          {{ t.footer.today }} ·
          <span class="text-on-surface">{{ duration(today.focusedMs) }}</span>
          {{ t.footer.focused }} ·
          <span class="text-on-surface">{{ t.sessions(today.sessions) }}</span>
        </p>
        <p>{{ t.tagline }}</p>
      </div>
    </footer>
  `,
})
export class SiteFooter {
  protected readonly i18n = inject(LanguageService);
  protected readonly history = inject(HistoryService);
  protected readonly duration = formatDuration;
}
