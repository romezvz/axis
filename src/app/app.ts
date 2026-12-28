import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ImmersiveService } from './core/immersive.service';
import { WakeLockService } from './core/wake-lock.service';
import { OpeningService } from './core/opening.service';
import { CompletionPopup } from './focus/completion-popup';
import { FocusSessionService } from './focus/focus-session.service';
import { LanguageService } from './core/language.service';
import { Opening } from './ui/opening';
import { SiteFooter } from './ui/site-footer';
import { SiteHeader } from './ui/site-header';

/**
 * Application shell: a header and one screen, Focus (Jose, 2026-12-21: no History, Settings,
 * or navigation). The footer shows only while no session is on; immersive mode hides both.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, CompletionPopup, Opening],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col' },
  template: `
    @let shell = !immersive.active();
    <button
      type="button"
      (click)="main.focus()"
      class="focus-ring sr-only rounded-sm bg-primary text-label-md text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:px-4 focus:py-2"
    >
      {{ i18n.t().header.skip }}
    </button>
    @if (shell) {
      <app-site-header />
    }
    <main #main id="main" tabindex="-1" class="flex flex-1 flex-col outline-none">
      <router-outlet (activate)="opening.ready.set(true)" />
    </main>
    @if (shell && !focus.session()) {
      <app-site-footer />
    } @else if (shell) {
      <!-- The footer's space, so the clock stays where it was when a session starts. -->
      <div
        aria-hidden="true"
        class="hidden shrink-0 pb-[max(8px,env(safe-area-inset-bottom))] low:pb-[env(safe-area-inset-bottom)] md:pb-[max(16px,env(safe-area-inset-bottom))] foot:block"
      >
        <div class="h-11"></div>
      </div>
    }
    <app-completion-popup />
    @if (opening.playing() && !focus.session()) {
      <app-opening />
    }
  `,
})
export class App {
  protected readonly i18n = inject(LanguageService);
  protected readonly focus = inject(FocusSessionService);
  protected readonly immersive = inject(ImmersiveService);
  protected readonly opening = inject(OpeningService);

  constructor() {
    inject(WakeLockService);
  }
}
