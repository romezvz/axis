import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { formatClock, minutesToMs } from '../core/format';
import { Dial, DialStyle } from '../ui/dial';

export interface DialOption {
  readonly key: string;
  readonly minutes: number;
  readonly look: DialStyle;
  /** Accessible name. */
  readonly label: string;
}

/** What the chosen dial shows while its time runs. */
export interface LiveDial {
  readonly minutes: number;
  readonly clock: string;
  readonly paused: boolean;
}

/** A shorter drag is a tap. */
const TAP = 8;
/** A flick this long already moves to the next dial. */
const FLICK = 36;

/**
 * The landing's row of dials, made a control: one time is chosen by dragging, tapping or with the
 * arrow keys (radio group). With `live` the time runs: the others fade and only that one stays,
 * exactly where it was; the row is then a drawing and the page tells the time to screen readers.
 *
 * The parent sets the diameter in `--dial` and the distance between centres in `--pitch`.
 * `compact` puts all of them side by side, for the popup.
 */
@Component({
  selector: 'app-dial-row',
  imports: [Dial],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    <div
      [class]="compact() ? 'side' : 'strip'"
      [class.live]="live()"
      [class.sliding]="sliding()"
      [attr.role]="live() ? null : 'radiogroup'"
      [attr.aria-label]="live() ? null : label()"
      [attr.aria-hidden]="live() ? true : null"
      [attr.inert]="live() ? '' : null"
      (keydown)="onKeydown($event)"
      (pointerdown)="grab($event)"
      (pointermove)="move($event)"
      (pointerup)="release($event)"
      (pointercancel)="cancel()"
    >
      <div
        class="track"
        (transitionend)="settled($event)"
        [style.--at]="index()"
        [style.--drag.px]="drag()"
      >
        @for (option of dials(); track option.key; let i = $index) {
          <button
            type="button"
            role="radio"
            class="focus-ring dial"
            [class.current]="option.current"
            [style.--index]="i"
            [attr.aria-checked]="option.current"
            [attr.aria-label]="option.label"
            [attr.data-dial]="option.key"
            [tabIndex]="option.current ? 0 : -1"
            (click)="choose(option.key)"
          >
            <app-dial
              [minutes]="option.minutes"
              [look]="option.look"
              [clock]="option.clock"
              [tone]="option.tone"
            />
          </button>
        }
      </div>
    </div>
    @if (!compact()) {
      <!-- On phones the neighbours barely show: the dots tell there are more. -->
      <div class="dots" [class.invisible]="live()" aria-hidden="true">
        @for (option of dials(); track option.key) {
          <span [class.on]="option.current"></span>
        }
      </div>
    }
  `,
  styles: `
    :host {
      --rest: 1;
    }
    .strip {
      position: relative;
      /* Room for the focus ring. */
      height: calc(var(--dial) + 8px);
      overflow: hidden;
      touch-action: pan-y;
      user-select: none;
      --fade: 5%;
      -webkit-mask-image: linear-gradient(
        90deg,
        transparent,
        #000 var(--fade) calc(100% - var(--fade)),
        transparent
      );
      mask-image: linear-gradient(
        90deg,
        transparent,
        #000 var(--fade) calc(100% - var(--fade)),
        transparent
      );
    }
    .strip .track {
      position: absolute;
      top: 4px;
      left: calc(50% - var(--dial) / 2);
      width: var(--dial);
      height: var(--dial);
      transform: translateX(calc(var(--at) * -1 * var(--pitch) + var(--drag)));
    }
    .sliding .track {
      transition: transform 500ms cubic-bezier(0.22, 0.9, 0.24, 1);
    }
    .strip .dial {
      position: absolute;
      inset: 0 auto auto 0;
      transform: translateX(calc(var(--index) * var(--pitch)));
      transition: opacity 500ms;
    }
    .dial {
      border-radius: 9999px;
    }
    .live .dial:not(.current) {
      opacity: 0;
    }
    .side {
      /* Small dials need a thicker line to look the same. */
      --weight: 2.6;
    }
    .side .track {
      display: flex;
      justify-content: center;
      gap: 12px;
    }
    .dots {
      display: flex;
      justify-content: center;
      gap: 6px;
      margin-top: 8px;
    }
    .dots span {
      width: 5px;
      height: 5px;
      border-radius: 9999px;
      background: rgb(var(--color-border-strong));
      transition: background-color 300ms;
    }
    .dots .on {
      background: rgb(var(--color-primary));
    }
    @media (min-width: 1024px) {
      .strip {
        --fade: 16%;
      }
      .dots {
        display: none;
      }
    }
    @media (hover: hover) {
      .dial:not(.current):hover {
        --color-border-strong: var(--color-muted);
      }
    }
  `,
})
export class DialRow {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly options = input.required<readonly DialOption[]>();
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  readonly live = input<LiveDial | null>(null);
  readonly compact = input(false);
  readonly picked = output<string>();

  protected readonly index = computed(() =>
    Math.max(
      0,
      this.options().findIndex((option) => option.key === this.value()),
    ),
  );
  protected readonly dials = computed(() => {
    const live = this.live();
    return this.options().map((option, i) => {
      const current = i === this.index();
      const own = current && live;
      return {
        ...option,
        current,
        minutes: own ? own.minutes : option.minutes,
        clock: own ? own.clock : formatClock(minutesToMs(option.minutes)),
        tone: !current
          ? ('off' as const)
          : own && own.paused
            ? ('paused' as const)
            : ('on' as const),
      };
    });
  });

  /** How far the row is being dragged, in px. */
  protected readonly drag = signal(0);
  /** The row slides only after a choice: opening the page or changing its dials never moves it. */
  protected readonly sliding = signal(false);
  private from: number | null = null;
  private dragged = false;

  protected choose(key: string): void {
    // The click that ends a drag is not a choice.
    if (this.dragged) return;
    this.pick(this.options().findIndex((option) => option.key === key));
  }

  protected grab(event: PointerEvent): void {
    this.dragged = false;
    this.from = this.compact() || this.live() || event.button !== 0 ? null : event.clientX;
  }

  protected move(event: PointerEvent): void {
    if (this.from === null) return;
    const distance = event.clientX - this.from;
    if (!this.dragged) {
      if (Math.abs(distance) < TAP) return;
      this.dragged = true;
      this.sliding.set(false);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    // Past the first and the last, the row resists.
    const end = distance > 0 ? this.index() === 0 : this.index() === this.options().length - 1;
    this.drag.set(end ? distance / 4 : distance);
  }

  protected release(event: PointerEvent): void {
    if (this.from !== null && this.dragged) {
      const distance = event.clientX - this.from;
      const [first, second] = this.host.nativeElement.querySelectorAll('.dial');
      const pitch = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      const steps =
        Math.abs(distance) < FLICK
          ? 0
          : Math.sign(distance) * Math.max(1, Math.round(Math.abs(distance) / pitch));
      this.pick(this.index() - steps);
    }
    this.cancel();
  }

  protected settled(event: TransitionEvent): void {
    if (event.target === event.currentTarget) this.sliding.set(false);
  }

  protected cancel(): void {
    if (this.drag() !== 0) this.sliding.set(true);
    this.from = null;
    this.drag.set(0);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const last = this.options().length - 1;
    const target = {
      ArrowRight: this.index() + 1,
      ArrowDown: this.index() + 1,
      ArrowLeft: this.index() - 1,
      ArrowUp: this.index() - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const next = this.pick(target);
    this.host.nativeElement.querySelectorAll<HTMLElement>('.dial')[next]?.focus({
      preventScroll: true,
    });
  }

  private pick(index: number): number {
    const options = this.options();
    const next = Math.min(Math.max(index, 0), options.length - 1);
    if (next !== this.index()) {
      this.sliding.set(true);
      this.picked.emit(options[next].key);
    }
    return next;
  }
}
