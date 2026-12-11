import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ImmersiveService } from './core/immersive.service';
import { InstallService } from './core/install.service';
import { CompletionPopup } from './focus/completion-popup';
import { LanguageService } from './core/language.service';
import { BottomNav } from './ui/bottom-nav';
import { SiteFooter } from './ui/site-footer';
import { SiteHeader } from './ui/site-header';

/**
 * Application shell: one responsive layout. Mobile (< 768 px): header and bottom navigation.
 * Tablet and desktop: header with the navigation and a discreet footer. Immersive mode hides all
 * three and leaves the page alone.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, BottomNav, CompletionPopup],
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
      <router-outlet />
    </main>
    @if (shell) {
      <app-site-footer class="hidden md:block" />
      <app-bottom-nav class="sticky bottom-0 md:hidden" />
    }
    <app-completion-popup />
  `,
})
export class App {
  protected readonly i18n = inject(LanguageService);
  protected readonly immersive = inject(ImmersiveService);

  constructor() {
    inject(InstallService);
  }
}
