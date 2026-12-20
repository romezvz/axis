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

const TOTAL_MS = minutesToMs(25);
/** Ring length in path units: one per second, so a dash offset reads as seconds. */
const RING = TOTAL_MS / 1000;

/**
 * The landing's 25-minute countdown. Display only: it knows nothing about sessions, history, sound
 * or storage. One clock drives the digits, the ring and the dot, so they cannot drift apart. After
 * 25 minutes it quietly starts over.
 *
 * The dot moves clockwise from twelve; the line ahead of it is the time left. The parent sets the
 * diameter in `--size`.
 */
@Component({
  selector: 'app-living-timer',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block size-[var(--size)] shrink-0' },
  template: `
    @let l = i18n.t().landing;
    <div role="img" [attr.aria-label]="l.timer" class="size-full">
      <svg viewBox="0 0 400 400" fill="none" class="size-full" aria-hidden="true">
        <circle cx="200" cy="200" r="194" stroke-width="1.25" class="stroke-border" />
        <path
          d="M200 6v9M394 200h-9M200 394v-9M6 200h9"
          stroke-width="1.25"
          class="stroke-border-strong"
        />
        <circle
          cx="200"
          cy="200"
          r="194"
          transform="rotate(-90 200 200)"
          stroke-width="1.6"
          [attr.pathLength]="ring"
          [attr.stroke-dasharray]="ring + ' ' + ring"
          [attr.stroke-dashoffset]="2 * ring - elapsedSeconds()"
          class="stroke-primary"
          data-ring
        />
        <circle
          cx="200"
          cy="6"
          r="5"
          [attr.transform]="'rotate(' + (elapsedSeconds() / ring) * 360 + ' 200 200)'"
          class="fill-primary"
          data-dot
        />
      </svg>
      <span
        aria-hidden="true"
        class="absolute inset-0 flex select-none items-center justify-center text-[length:calc(var(--size)*0.25)] pr-[0.035em] leading-none tracking-[-0.035em] tabular-nums"
        data-clock
        >{{ clock() }}</span
      >
    </div>
    <button
      type="button"
      (click)="toggle()"
      [attr.aria-label]="playing() ? l.pause : l.play"
      [title]="playing() ? l.pause : l.play"
      class="focus-ring absolute bottom-[11%] left-1/2 flex size-11 -translate-x-1/2 items-center justify-center rounded-full text-secondary transition-colors duration-state-change ease-state-change hover:text-on-background"
    >
      <svg [appIcon]="playing() ? 'pause' : 'play'" class="size-3.5 fill-current"></svg>
    </button>
  `,
})
export class LivingTimer {
  protected readonly i18n = inject(LanguageService);
  protected readonly ring = RING;

  private readonly reducedMotion =
    inject(DOCUMENT).defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  /** Ten small steps a second look continuous at this size; with reduced motion, one per second. */
  private readonly stepMs = this.reducedMotion ? 1000 : 100;

  protected readonly playing = signal(false);
  private readonly elapsedMs = signal(0);
  private startedAt = 0;
  private timeout: ReturnType<typeof setTimeout> | undefined;

  protected readonly elapsedSeconds = computed(() => (this.elapsedMs() % TOTAL_MS) / 1000);
  protected readonly clock = computed(() =>
    formatClock(TOTAL_MS - (this.elapsedMs() % TOTAL_MS), true),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timeout));
    // With reduced motion it waits at 25:00 until asked.
    if (!this.reducedMotion) this.toggle();
  }

  protected toggle(): void {
    this.playing.update((playing) => !playing);
    if (this.playing()) {
      this.startedAt = performance.now() - this.elapsedMs();
      this.schedule();
    } else {
      clearTimeout(this.timeout);
    }
  }

  /** Reads the clock instead of counting ticks, and lands each step on its boundary. */
  private schedule(): void {
    this.timeout = setTimeout(
      () => {
        this.elapsedMs.set(performance.now() - this.startedAt);
        this.schedule();
      },
      this.stepMs - (this.elapsedMs() % this.stepMs),
    );
  }
}
