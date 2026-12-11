import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  viewChildren,
} from '@angular/core';
import { Icon, IconName } from '../core/icon';

export interface SegmentOption<T> {
  readonly value: T;
  readonly label: string;
  readonly icon?: IconName;
}

/**
 * Single choice among a few options (radio group): mode tabs, duration chips, theme, language.
 * Arrow keys move the selection, as with native radios; only the selected option is in the Tab order.
 * `tabs`: filled selection inside a bordered track. `chips`: separate outlined buttons.
 */
@Component({
  selector: 'app-segmented',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="radiogroup"
      [attr.aria-label]="label()"
      (keydown)="onKeydown($event)"
      [class]="trackClass()"
    >
      @for (option of options(); track option.value; let i = $index) {
        @let selected = option.value === value();
        <button
          #option
          type="button"
          role="radio"
          [attr.aria-checked]="selected"
          [tabIndex]="selected ? 0 : -1"
          (click)="value.set(option.value)"
          [class]="selected ? selectedClass() : idleClass()"
        >
          @if (option.icon) {
            <svg [appIcon]="option.icon" class="size-4 shrink-0 max-[359px]:hidden"></svg>
          }
          <span class="min-w-0 text-center leading-tight [overflow-wrap:anywhere] [hyphens:auto]">{{
            option.label
          }}</span>
        </button>
      }
    </div>
  `,
})
export class Segmented<T> {
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('option');

  readonly options = input.required<readonly SegmentOption<T>[]>();
  readonly value = model.required<T>();
  readonly label = input.required<string>();
  readonly variant = input<'tabs' | 'chips'>('tabs');
  /** Options share the full width equally. */
  readonly fill = input(false);
  /** Track colour for use on a `surface` card. */
  readonly onSurface = input(false);

  private readonly base =
    'focus-ring inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-sm px-1 py-1 text-label-md min-[360px]:px-3 tabular-nums transition-colors duration-state-change ease-state-change md:min-h-9 md:px-4';

  protected readonly trackClass = computed(() => {
    // Options grow from their content width, so a long label (Catalan "Temporitzador") keeps its word.
    const layout = this.fill() ? 'flex w-full [&>*]:flex-auto' : 'inline-flex';
    return this.variant() === 'tabs'
      ? `${layout} gap-1 rounded border border-border p-1 ${this.onSurface() ? 'bg-background' : 'bg-surface'}`
      : `${layout} gap-2`;
  });

  protected readonly selectedClass = computed(() =>
    this.variant() === 'tabs'
      ? `${this.base} bg-primary text-on-primary`
      : `${this.base} border border-on-surface bg-surface-elevated text-on-surface`,
  );

  protected readonly idleClass = computed(() =>
    this.variant() === 'tabs'
      ? `${this.base} text-secondary hover:text-on-surface`
      : `${this.base} border border-border bg-surface text-secondary hover:border-border-strong hover:text-on-surface`,
  );

  protected onKeydown(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const home = event.key === 'Home';
    const endKey = event.key === 'End';
    if (step === undefined && !home && !endKey) return;
    event.preventDefault();
    const options = this.options();
    const current = options.findIndex((option) => option.value === this.value());
    const index = home
      ? 0
      : endKey
        ? options.length - 1
        : (current + (step ?? 0) + options.length) % options.length;
    this.value.set(options[index].value);
    this.buttons()[index]?.nativeElement.focus();
  }
}
