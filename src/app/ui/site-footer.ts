import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { InstallService } from '../core/install.service';
import { LanguageService } from '../core/language.service';

/** One drawing per step: share, add to the home screen, done. */
const STEP_ICONS = [
  'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2',
  'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8',
  'm5 12 5 5L20 7',
];

/**
 * The same footer in PROOF, AXIS and LORE (Jose, 2026-12-21): "Install the app" on phones and
 * tablets that can install it, and the signature, alone and centred everywhere else. iOS has no
 * install dialog, so there a sheet explains the steps. Hidden on low desktop windows and on phones
 * held sideways (the `foot` variant).
 */
@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'hidden shrink-0 foot:block', '(window:resize)': 'close()' },
  template: `
    @let t = i18n.t();
    @let method = install.method();
    <footer
      class="px-gutter md:px-8 pb-[max(8px,env(safe-area-inset-bottom))] low:pb-[env(safe-area-inset-bottom)] md:pb-[max(16px,env(safe-area-inset-bottom))]"
    >
      <div
        class="mx-auto w-full max-w-6xl flex items-center gap-4"
        [class]="method ? 'justify-between' : 'justify-center'"
      >
        @if (method) {
          <button
            #trigger
            type="button"
            [attr.aria-haspopup]="method === 'ios' ? 'dialog' : null"
            [attr.aria-expanded]="method === 'ios' ? open() : null"
            (click)="start()"
            class="focus-ring inline-flex min-h-11 items-center rounded-sm text-label-md gap-2 font-semibold text-on-surface"
            data-install
          >
            <svg
              class="size-[18px]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
              <path d="M12 8.5v7M8.5 12h7" />
            </svg>
            <span>{{ t.install.action }}</span>
          </button>
        }
        <a
          href="https://romezvz.com"
          target="_blank"
          rel="noopener"
          class="focus-ring inline-flex min-h-11 items-center rounded-sm text-label-md text-secondary underline-offset-4 hover:underline"
          >{{ t.landing.signature }}<span class="sr-only"> {{ t.landing.newTab }}</span></a
        >
      </div>
    </footer>

    <dialog
      #dialog
      aria-labelledby="install-title"
      (click)="onDialogClick($event)"
      (close)="open.set(false)"
    >
      <div class="rounded-lg border border-border bg-background p-6 text-on-surface">
        <h2 id="install-title" class="text-headline-md">{{ t.install.title }}</h2>
        <ol class="mt-4 flex flex-col gap-4">
          @for (step of t.install.steps; track $index) {
            <li class="flex items-center gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded bg-surface">
                <svg
                  class="size-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path [attr.d]="icons[$index]" />
                </svg>
              </span>
              <div>
                <p class="text-label-lg font-semibold">{{ step.title }}</p>
                <p class="text-body-sm text-secondary">{{ step.note }}</p>
              </div>
            </li>
          }
        </ol>
        <button type="button" (click)="close()" class="btn-primary mt-6 min-h-12 w-full">
          {{ t.install.done }}
        </button>
      </div>
    </dialog>
  `,
  // Phones: a floating sheet, like the language menu. From 768 px, a panel above its button.
  styles: `
    dialog {
      position: fixed;
      inset: auto 0 0;
      width: min(calc(100% - 32px), 358px);
      max-width: none;
      margin: 0 auto;
      padding: 0 0 max(16px, env(safe-area-inset-bottom));
      border: 0;
      background: transparent;
    }
    dialog::backdrop {
      background: rgb(23 23 23 / 0.25);
    }
    :host-context(.dark) dialog::backdrop {
      background: rgb(0 0 0 / 0.5);
    }
    @media (min-width: 768px) {
      dialog {
        inset: auto auto var(--bottom) var(--left);
        margin: 0;
        padding: 0;
      }
    }
  `,
})
export class SiteFooter {
  protected readonly i18n = inject(LanguageService);
  protected readonly install = inject(InstallService);
  protected readonly icons = STEP_ICONS;
  protected readonly open = signal(false);
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected start(): void {
    if (this.install.method() === 'prompt') {
      void this.install.prompt();
      return;
    }
    const dialog = this.dialog().nativeElement;
    const rect = this.trigger()?.nativeElement.getBoundingClientRect();
    if (!rect || dialog.open) return;
    dialog.style.setProperty('--bottom', `${Math.round(innerHeight - rect.top + 8)}px`);
    dialog.style.setProperty('--left', `${Math.round(rect.left)}px`);
    dialog.showModal();
    this.open.set(true);
  }

  /** The browser gives focus back to the button. */
  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  /** A click on the dialog itself (not the panel) is a click outside. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
