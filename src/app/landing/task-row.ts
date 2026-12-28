import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { formatClock, minutesToMs } from '../core/format';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';

type Style = 'line' | 'ticks' | 'arc' | 'blocks';

/** Lengths AXIS offers, each with its own drawing. The task of each one comes from the texts. */
const DIALS: readonly { minutes: number; style: Style }[] = [
  { minutes: 25, style: 'line' },
  { minutes: 15, style: 'ticks' },
  { minutes: 45, style: 'arc' },
  { minutes: 5, style: 'blocks' },
];

/** Dials drawn at each side of the current one: enough for a 3000 px screen while the row moves. */
const SIDE = 4;
/** Rhythm, in ms. MOVE matches the row's transition in the styles. */
const TYPE = 55;
const ERASE = 20;
const HOLD = 3200;
const MOVE = 1000;

const RADIUS = 180;
const point = (radius: number, minute: number) => {
  const angle = (minute * Math.PI) / 30;
  const x = 200 + radius * Math.sin(angle);
  const y = 200 - radius * Math.cos(angle);
  return `${x.toFixed(2)} ${y.toFixed(2)}`;
};
const arc = (from: number, to: number) =>
  `M${point(RADIUS, from)}A${RADIUS} ${RADIUS} 0 ${to - from > 30 ? 1 : 0} 1 ${point(RADIUS, to)}`;
const tick = (minute: number, length: number) =>
  `M${point(RADIUS, minute)}L${point(RADIUS - length, minute)}`;
const range = (length: number) => Array.from({ length }, (_, i) => i);

/** Every dial is an hour: its minutes are drawn over it, clockwise from twelve. */
function draw(minutes: number, style: Style) {
  const [x, y] = point(RADIUS, minutes).split(' ');
  const dot = style === 'line' ? { x, y } : null;
  const circle = arc(0, 30) + arc(30, 60);
  const quarters = [15, 30, 45].map((minute) => tick(minute, 10)).join('');
  switch (style) {
    case 'line':
      return { track: circle + quarters, lit: arc(0, minutes), width: 2, dot };
    case 'arc':
      return { track: circle, lit: arc(0, minutes), width: 3.5, dot };
    case 'ticks': {
      const ticks = (list: number[]) => list.map((m) => tick(m, m % 15 ? 9 : 13)).join('');
      const all = range(60);
      return { track: ticks(all.slice(minutes)), lit: ticks(all.slice(0, minutes)), width: 2, dot };
    }
    case 'blocks': {
      const blocks = range(12).map((i) => arc(i * 5 + 0.35, i * 5 + 4.65));
      const count = minutes / 5;
      return {
        track: blocks.slice(count).join(''),
        lit: blocks.slice(0, count).join(''),
        width: 3.5,
        dot,
      };
    }
  }
}

const DRAWN = DIALS.map(({ minutes, style }) => ({
  clock: formatClock(minutesToMs(minutes), true),
  ...draw(minutes, style),
}));
const dialAt = (index: number) => ((index % DIALS.length) + DIALS.length) % DIALS.length;

/**
 * The landing's row of dials: a task is typed and the dial with its time stands out; the rest wait
 * in grey. No number ever runs. Display only: it knows nothing about sessions, sound or storage.
 *
 * The parent sets the diameter in `--dial` and the distance between centres in `--pitch`.
 *
 * The dial in the middle is the pause button (WCAG 2.2.2). Its icon shows only when it helps: under
 * a mouse, with keyboard focus or while paused. With reduced motion the row rests at its first task.
 */
@Component({
  selector: 'app-task-row',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    @let l = i18n.t().landing;
    <p
      aria-hidden="true"
      class="sentence whitespace-nowrap text-center text-[clamp(20px,5.4vw,22px)] font-medium leading-8 tracking-[-0.022em] lg:text-[26px]"
      [class.still]="!playing()"
      data-task
      [textContent]="sentence()"
    ></p>
    <div class="strip" role="img" [attr.aria-label]="l.row">
      <div class="track" aria-hidden="true" [style.--at]="at()">
        @for (dial of dials(); track dial.index) {
          <div class="dial" [class.current]="dial.index === at()" [style.--index]="dial.index">
            <svg viewBox="12 12 376 376" fill="none" class="absolute inset-0 size-full">
              <path class="stroke-border-strong" stroke-width="1.2" [attr.d]="dial.track" />
              <path class="lit" [attr.stroke-width]="dial.width" [attr.d]="dial.lit" />
              @if (dial.dot; as dot) {
                <circle class="dot" [attr.cx]="dot.x" [attr.cy]="dot.y" r="5" />
              }
            </svg>
            <span class="clock" data-clock>{{ dial.clock }}</span>
          </div>
        }
      </div>
    </div>
    @if (!calm) {
      <button
        type="button"
        (click)="toggle()"
        [attr.aria-label]="playing() ? l.pause : l.play"
        class="toggle focus-ring relative mx-auto block rounded-full text-secondary"
        [class.paused]="!playing()"
      >
        <svg
          [appIcon]="playing() ? 'pause' : 'play'"
          class="hint absolute bottom-[18%] left-1/2 size-3.5 -translate-x-1/2 fill-current"
        ></svg>
      </button>
    }
  `,
  styles: `
    .sentence {
      margin-bottom: var(--gap);
    }
    .sentence::after {
      content: '';
      display: inline-block;
      width: 2px;
      height: 1em;
      margin-left: 3px;
      vertical-align: -0.13em;
      background: currentColor;
      animation: caret 1s steps(2, jump-none) infinite;
    }
    .sentence.still::after {
      animation: none;
    }
    @keyframes caret {
      to {
        opacity: 0;
      }
    }
    /* The neighbours fade towards the edges, so their digits never look cut. */
    .strip {
      position: relative;
      height: var(--dial);
      overflow: hidden;
      --fade: 7%;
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
    @media (min-width: 1024px) {
      .strip {
        --fade: 16%;
      }
    }
    .track,
    .dial {
      position: absolute;
      top: 0;
      width: var(--dial);
      height: var(--dial);
    }
    .track {
      left: calc(50% - var(--dial) / 2);
      transform: translateX(calc(var(--at) * -1 * var(--pitch)));
      transition: transform 1000ms cubic-bezier(0.65, 0, 0.35, 1);
    }
    .dial {
      left: 0;
      transform: translateX(calc(var(--index) * var(--pitch)));
    }
    .clock {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding-right: 0.04em;
      font-size: calc(var(--dial) * 0.26);
      line-height: 1;
      letter-spacing: -0.04em;
      font-variant-numeric: tabular-nums;
      color: rgb(var(--color-muted) / 0.75);
      transition: color 1000ms;
    }
    .lit {
      stroke: rgb(var(--color-border-strong));
      transition: stroke 1000ms;
    }
    .dot {
      fill: rgb(var(--color-border-strong));
      transition: fill 1000ms;
    }
    .current .clock {
      color: rgb(var(--color-primary));
    }
    .current .lit {
      stroke: rgb(var(--color-primary));
    }
    .current .dot {
      fill: rgb(var(--color-primary));
    }
    .toggle {
      width: var(--dial);
      height: var(--dial);
      margin-top: calc(var(--dial) * -1);
    }
    .hint {
      opacity: 0;
      transition: opacity 280ms;
    }
    .toggle.paused .hint,
    .toggle:focus-visible .hint {
      opacity: 1;
    }
    /* Only real hover: on touch it would stick after a tap. */
    @media (hover: hover) {
      .toggle:hover .hint {
        opacity: 1;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .sentence::after {
        content: none;
      }
    }
  `,
})
export class TaskRow {
  protected readonly i18n = inject(LanguageService);
  protected readonly calm =
    inject(DOCUMENT).defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  protected readonly playing = signal(!this.calm);
  /** Dial in the middle. It only grows; the tasks repeat. */
  protected readonly at = signal(0);
  private readonly chars = signal(Infinity);
  private erasing = false;
  private timeout: ReturnType<typeof setTimeout> | undefined;

  private readonly task = computed(() => this.i18n.t().landing.tasks[dialAt(this.at())]);
  protected readonly sentence = computed(() => this.task().slice(0, this.chars()));
  protected readonly dials = computed(() =>
    range(SIDE * 2 + 1).map((i) => {
      const index = this.at() - SIDE + i;
      return { index, ...DRAWN[dialAt(index)] };
    }),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timeout));
    this.wait(HOLD);
  }

  protected toggle(): void {
    this.playing.update((playing) => !playing);
    clearTimeout(this.timeout);
    if (this.playing()) this.step();
  }

  private wait(ms: number): void {
    if (this.playing()) this.timeout = setTimeout(() => this.step(), ms);
  }

  /** One key at a time: hold the task, erase it, move to the next dial and type its task. */
  private step(): void {
    const full = this.task().length;
    if (this.erasing || this.chars() >= full) {
      const left = Math.min(this.chars(), full) - 1;
      this.erasing = left > 0;
      this.chars.set(left);
      if (left > 0) return this.wait(ERASE);
      this.at.update((at) => at + 1);
      return this.wait(MOVE);
    }
    this.chars.update((chars) => chars + 1);
    this.wait(this.chars() >= full ? HOLD : TYPE);
  }
}
