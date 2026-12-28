import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  effect,
  inject,
  signal,
} from '@angular/core';
import { OpeningService } from '../core/opening.service';

/**
 * Opening of the installed app: a ring closes around the time of the chosen dial, exactly where that
 * dial is, and stays as the dial when the cover leaves and the rest appears.
 */
@Component({
  selector: 'app-opening',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'bg-background text-primary',
    'aria-hidden': 'true',
    '[class.run]': 'opening.ready()',
    '(click)': 'opening.end()',
    '(document:keydown)': 'opening.end()',
    '(animationend)': 'finish($event)',
  },
  template: `
    @if (ring(); as r) {
      <svg
        viewBox="0 0 400 400"
        fill="none"
        [style.left.px]="r.x"
        [style.top.px]="r.y"
        [style.width.px]="r.size"
      >
        <circle cx="200" cy="200" r="194" stroke-width="1.8" class="stroke-border" />
        <circle
          cx="200"
          cy="200"
          r="194"
          transform="rotate(-90 200 200)"
          stroke-width="2.6"
          pathLength="100"
          stroke="currentColor"
          class="line"
        />
        <circle cx="200" cy="6" r="6" fill="currentColor" class="dot" />
      </svg>
      <span [style.left.px]="r.x" [style.top.px]="r.y" [style.fontSize]="r.font">{{
        r.clock
      }}</span>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 60;
      overflow: hidden;
    }
    :host(.run) {
      animation: leave 500ms 1500ms ease-out both;
    }
    @keyframes leave {
      to {
        opacity: 0;
      }
    }
    svg {
      position: absolute;
      overflow: visible;
      translate: -50% -50%;
    }
    span {
      position: absolute;
      padding-right: 0.04em;
      translate: -50% -50%;
      line-height: 1;
      letter-spacing: -0.04em;
      font-variant-numeric: tabular-nums;
      animation: show 600ms 300ms ease-out both;
    }
    @keyframes show {
      from {
        opacity: 0;
      }
    }
    .line {
      stroke-dasharray: 100 100;
      animation: draw 1250ms 80ms cubic-bezier(0.45, 0, 0.4, 1) both;
    }
    .dot {
      transform-origin: 200px 200px;
      animation: turn 1250ms 80ms cubic-bezier(0.45, 0, 0.4, 1) both;
    }
    @keyframes draw {
      from {
        stroke-dashoffset: 100;
      }
      to {
        stroke-dashoffset: 0;
      }
    }
    @keyframes turn {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class Opening {
  protected readonly opening = inject(OpeningService);
  protected readonly ring = signal<{
    x: number;
    y: number;
    size: number;
    clock: string;
    font: string;
  } | null>(null);

  constructor() {
    const document = inject(DOCUMENT);
    const injector = inject(Injector);
    effect(() => {
      if (!this.opening.ready()) return;
      afterNextRender(
        () => {
          const dial = document.querySelector('[data-opening-dial] .current');
          const clock = dial?.querySelector('[data-clock]');
          if (!dial || !clock) return;
          const box = dial.getBoundingClientRect();
          this.ring.set({
            x: box.left + box.width / 2,
            y: box.top + box.height / 2,
            // The dial's circle is 360 of its 376 units; this one, 388 of 400.
            size: (box.width * (360 / 376)) / (388 / 400),
            clock: clock.textContent ?? '',
            font: getComputedStyle(clock).fontSize,
          });
        },
        { injector },
      );
    });
  }

  /** Only the cover's own fade ends it, not the pieces inside. */
  protected finish(event: AnimationEvent): void {
    if (event.target === event.currentTarget) this.opening.end();
  }
}
