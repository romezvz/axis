import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type DialStyle = 'line' | 'ticks' | 'arc' | 'blocks' | 'dots';

const RADIUS = 180;
const at = (radius: number, minute: number) => {
  const angle = (minute * Math.PI) / 30;
  return {
    x: (200 + radius * Math.sin(angle)).toFixed(2),
    y: (200 - radius * Math.cos(angle)).toFixed(2),
  };
};
const point = (radius: number, minute: number) => {
  const { x, y } = at(radius, minute);
  return `${x} ${y}`;
};
const arc = (from: number, to: number) =>
  to - from < 0.01
    ? ''
    : `M${point(RADIUS, from)}A${RADIUS} ${RADIUS} 0 ${to - from > 30 ? 1 : 0} 1 ${point(RADIUS, to)}`;
const tick = (minute: number, length: number) =>
  `M${point(RADIUS, minute)}L${point(RADIUS - length, minute)}`;
const range = (length: number) => Array.from({ length }, (_, i) => i);
const ticks = (list: number[]) => list.map((m) => tick(m, m % 15 ? 9 : 13)).join('');

const CIRCLE = arc(0, 30) + arc(30, 60);
const QUARTERS = [15, 30, 45].map((minute) => tick(minute, 10)).join('');
const BLOCKS = range(12).map((i) => ({ from: i * 5 + 0.35, to: i * 5 + 4.65 }));

/** Every dial is an hour: its minutes (0 to 60) are drawn over it, clockwise from twelve. */
export function drawDial(minutes: number, style: DialStyle) {
  switch (style) {
    case 'line':
      return {
        track: CIRCLE + QUARTERS,
        lit: arc(0, minutes),
        width: 2,
        dot: at(RADIUS, minutes),
      };
    case 'dots':
      return { track: CIRCLE, lit: arc(0, minutes), width: 2, dot: at(RADIUS, minutes) };
    case 'arc':
      return { track: CIRCLE, lit: arc(0, minutes), width: 3.5, dot: null };
    case 'ticks':
      return {
        track: ticks(range(60).filter((m) => m >= minutes)),
        lit: ticks(range(60).filter((m) => m < minutes)),
        width: 2,
        dot: null,
      };
    case 'blocks':
      return {
        track: BLOCKS.filter((b) => b.to > minutes)
          .map((b) => arc(b.from, b.to))
          .join(''),
        lit: BLOCKS.filter((b) => b.from < minutes)
          .map((b) => arc(b.from, Math.min(b.to, minutes)))
          .join(''),
        width: 3.5,
        dot: null,
      };
  }
}

/**
 * One dial: the time in the middle and its minutes around it. The landing's row and the app share
 * it. The parent sets its diameter in `--dial`; `tone` is `on` for the one that counts, `off` for
 * the ones waiting and `paused`.
 */
@Component({
  selector: 'app-dial',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'tone()' },
  template: `
    @let d = drawing();
    <svg viewBox="12 12 376 376" fill="none" aria-hidden="true">
      <path
        class="stroke-border-strong"
        [style.--width]="look() === 'dots' ? 2 : 1.2"
        [attr.stroke-dasharray]="look() === 'dots' ? '1.6 9' : null"
        [attr.d]="d.track"
      />
      <path class="lit" [style.--width]="d.width" [attr.d]="d.lit" />
      @if (d.dot; as dot) {
        <circle class="dot" [attr.cx]="dot.x" [attr.cy]="dot.y" r="5" />
      }
    </svg>
    <span class="clock" [style.--long]="clock().length > 5 ? 0.76 : 1" data-clock>{{
      clock()
    }}</span>
  `,
  styles: `
    :host {
      --ink: var(--color-border-strong);
      --digits: rgb(var(--color-muted) / var(--rest, 0.75));
      position: relative;
      display: block;
      width: var(--dial);
      height: var(--dial);
    }
    :host(.on) {
      --ink: var(--color-primary);
      --digits: rgb(var(--color-primary));
    }
    :host(.paused) {
      --ink: var(--color-secondary);
      --digits: rgb(var(--color-secondary));
    }
    svg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    path {
      stroke-width: calc(var(--width) * var(--weight, 1));
    }
    .lit {
      stroke: rgb(var(--ink));
      transition: stroke var(--fade-tone, 500ms);
    }
    .dot {
      fill: rgb(var(--ink));
      transition: fill var(--fade-tone, 500ms);
    }
    .clock {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding-right: 0.04em;
      font-size: calc(var(--dial) * 0.26 * var(--long));
      font-weight: 400;
      line-height: 1;
      letter-spacing: -0.04em;
      font-variant-numeric: tabular-nums;
      color: var(--digits);
      transition: color var(--fade-tone, 500ms);
    }
  `,
})
export class Dial {
  /** Minutes drawn around the dial, 0 to 60. */
  readonly minutes = input.required<number>();
  readonly look = input.required<DialStyle>();
  readonly clock = input.required<string>();
  readonly tone = input<'on' | 'off' | 'paused'>('on');
  protected readonly drawing = computed(() => drawDial(this.minutes(), this.look()));
}
