import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { LANGS, LANG_NAMES, Lang } from '../core/i18n';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';

/** Same width as `.language-dialog` from 768 px. */
const POPOVER_WIDTH = 176;

/**
 * "EN ⌄" button and the three languages, as in the other apps of the family. One native modal
 * <dialog>: a floating sheet on phones, a popover under the button from 768 px. The dialog gives
 * focus trapping, Escape and focus return; arrows, Home and End move between languages.
 */
@Component({
  selector: 'app-language-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:resize)': 'close()' },
  template: `
    <button
      #trigger
      type="button"
      [attr.aria-label]="i18n.t().header.language + ': ' + i18n.lang().toUpperCase()"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      (click)="show()"
      (keydown.arrowDown)="show($event)"
      class="focus-ring inline-flex min-h-11 items-center gap-1 rounded-sm px-3 text-label-md font-semibold text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface"
      [class]="open() ? 'bg-surface' : ''"
    >
      <span>{{ i18n.lang().toUpperCase() }}</span>
      <svg appIcon="chevron-down" class="size-4 text-secondary"></svg>
    </button>

    <dialog
      #dialog
      class="language-dialog"
      [attr.aria-label]="i18n.t().header.language"
      (click)="onDialogClick($event)"
      (close)="open.set(false)"
      (keydown)="onMenuKey($event)"
    >
      <div
        role="menu"
        [attr.aria-label]="i18n.t().header.language"
        class="flex animate-surface-enter flex-col gap-1 rounded-lg border border-border bg-background p-4 md:rounded md:p-1 md:shadow-lg md:shadow-black/5"
      >
        @for (lang of langs; track lang) {
          @let active = lang === i18n.lang();
          <button
            #item
            type="button"
            role="menuitemradio"
            [attr.aria-checked]="active"
            [attr.lang]="lang"
            (click)="choose(lang)"
            class="focus-ring flex min-h-12 w-full items-center justify-between rounded px-4 text-label-lg text-on-surface mouse:min-h-10 md:rounded-sm md:px-3 md:text-label-md"
            [class]="active ? 'bg-surface font-semibold' : 'hover:bg-surface'"
          >
            <span>{{ names[lang] }}</span>
            @if (active) {
              <svg appIcon="check" class="size-4"></svg>
            }
          </button>
        }
      </div>
    </dialog>
  `,
})
export class LanguageMenu {
  protected readonly i18n = inject(LanguageService);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>('item');
  protected readonly langs = LANGS;
  protected readonly names = LANG_NAMES;
  protected readonly open = signal(false);

  protected show(event?: Event): void {
    event?.preventDefault();
    const dialog = this.dialog().nativeElement;
    if (dialog.open) return;
    const rect = this.trigger().nativeElement.getBoundingClientRect();
    dialog.style.setProperty('--top', `${Math.round(rect.bottom + 8)}px`);
    dialog.style.setProperty('--left', `${Math.round(rect.right - POPOVER_WIDTH)}px`);
    dialog.showModal();
    this.open.set(true);
    this.items()[this.langs.indexOf(this.i18n.lang())]?.nativeElement.focus();
  }

  /** The browser gives focus back to the button. */
  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open) dialog.close();
  }

  protected choose(lang: Lang): void {
    this.close();
    this.i18n.set(lang);
  }

  /** A click on the dialog itself (not the panel) is a click outside the menu. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  protected onMenuKey(event: KeyboardEvent): void {
    const items = this.items().map((i) => i.nativeElement);
    const current = items.indexOf(event.target as HTMLButtonElement);
    const move = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (move) {
      event.preventDefault();
      items[(current + move + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  }
}
