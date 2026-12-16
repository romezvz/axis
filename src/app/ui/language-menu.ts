import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
  viewChildren,
  Injector,
} from '@angular/core';
import { LANGS, LANG_NAMES, Lang } from '../core/i18n';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';

/**
 * "EN ⌄" menu button with the three languages, as in ROMEZVZ and PROOF.
 * Menu-button keyboard pattern: arrows move, Home/End jump, Escape closes and returns focus.
 */
@Component({
  selector: 'app-language-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'relative',
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'close(true)',
  },
  template: `
    <button
      #trigger
      type="button"
      [attr.aria-label]="i18n.t().header.language + ': ' + i18n.lang().toUpperCase()"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      aria-controls="lang-menu"
      (click)="toggle()"
      (keydown.arrowDown)="show($event)"
      class="focus-ring inline-flex min-h-11 items-center gap-1 rounded-sm border bg-surface px-3 text-label-md font-semibold text-on-surface transition-colors duration-state-change ease-state-change hover:bg-surface-elevated md:min-h-10"
      [class]="open() ? 'border-on-surface' : 'border-border'"
    >
      <span>{{ i18n.lang().toUpperCase() }}</span>
      <svg
        appIcon="chevron-down"
        class="size-4 text-secondary transition-transform duration-state-change"
        [class.rotate-180]="open()"
      ></svg>
    </button>

    @if (open()) {
      <div
        id="lang-menu"
        role="menu"
        [attr.aria-label]="i18n.t().header.language"
        (keydown)="onMenuKey($event)"
        class="absolute right-0 top-full z-40 mt-2 flex w-44 animate-surface-enter flex-col gap-1 rounded border border-border bg-background p-1 shadow-lg shadow-black/5"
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
            class="focus-ring flex min-h-11 w-full items-center justify-between rounded-sm px-3 text-label-md text-on-surface md:min-h-10"
            [class]="active ? 'bg-surface font-semibold' : 'hover:bg-surface'"
          >
            <span>{{ names[lang] }}</span>
            @if (active) {
              <svg appIcon="check" class="size-4"></svg>
            }
          </button>
        }
      </div>
    }
  `,
})
export class LanguageMenu {
  protected readonly i18n = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>('item');
  protected readonly langs = LANGS;
  protected readonly names = LANG_NAMES;
  protected readonly open = signal(false);

  protected toggle(): void {
    if (this.open()) this.close(false);
    else this.show();
  }

  protected show(event?: Event): void {
    event?.preventDefault();
    this.open.set(true);
    // Focus the current language once the menu is rendered.
    afterNextRender(
      () => this.items()[this.langs.indexOf(this.i18n.lang())]?.nativeElement.focus(),
      { injector: this.injector },
    );
  }

  protected close(restoreFocus: boolean): void {
    if (!this.open()) return;
    this.open.set(false);
    if (restoreFocus) this.trigger().nativeElement.focus();
  }

  protected choose(lang: Lang): void {
    this.i18n.set(lang);
    this.close(true);
  }

  protected onMenuKey(event: KeyboardEvent): void {
    const items = this.items().map((i) => i.nativeElement);
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const move = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[event.key];
    if (move) {
      event.preventDefault();
      items[(current + move + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      this.close(false);
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close(false);
  }
}
