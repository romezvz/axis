import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { AmbientButton } from '../ambient/ambient-button';
import { formatClock, formatDuration } from '../core/format';
import { Icon } from '../core/icon';
import { ImmersiveService } from '../core/immersive.service';
import { LanguageService } from '../core/language.service';
import { ThoughtDialogs } from '../thoughts/thought-dialogs';
import { ThoughtsService } from '../thoughts/thoughts.service';
import { Brand } from '../ui/brand';
import { Dialog } from '../ui/dialog';
import { SegmentOption, Segmented } from '../ui/segmented';
import { FocusSessionService, MAX_INTENTION_LENGTH } from './focus-session.service';
import {
  BREAK_MINUTES,
  BreakMinutes,
  FOCUS_MODES,
  FocusMode,
  TIMER_MINUTES,
  TimerMinutes,
} from './session';

type View = 'setup' | 'running' | 'focusDone' | 'breakDone';

/**
 * Focus experience: setup (mode, intention, duration), the running session or break, and what comes
 * after. Immersive mode is a presentation of this same page: no navigation, controls at the bottom.
 */
@Component({
  selector: 'app-focus-page',
  imports: [NgTemplateOutlet, Segmented, Icon, Brand, Dialog, AmbientButton, ThoughtDialogs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col', '(document:keydown.escape)': 'onEscape()' },
  template: `
    @let t = i18n.t();
    @let f = t.focus;
    @let session = focus.session();
    @let immersive = immersiveMode.active();

    <ng-template #controls>
      <div
        class="grid w-full grid-cols-2 gap-2 md:flex md:w-auto md:gap-3 max-md:[&>button]:min-w-0 max-md:[&>button]:px-3"
      >
        @if (session) {
          @if (session.status === 'paused') {
            <button type="button" (click)="focus.resume()" class="btn-primary min-h-[52px] px-8">
              <svg appIcon="play" class="size-4"></svg>{{ f.resume }}
            </button>
          } @else {
            <button type="button" (click)="focus.pause()" class="btn-primary min-h-[52px] px-8">
              <svg appIcon="pause" class="size-4"></svg>{{ f.pause }}
            </button>
          }
          @if (session.kind === 'break') {
            <button type="button" (click)="focus.end()" class="btn-secondary min-h-[52px] px-6">
              {{ f.skipBreak }}
            </button>
          } @else {
            <button
              type="button"
              (click)="requestEnd()"
              class="btn-secondary min-h-[52px] px-6 text-secondary hover:text-on-surface"
            >
              <svg appIcon="square" class="size-4 max-[379px]:hidden"></svg>{{ f.end }}
            </button>
          }
        }
      </div>
    </ng-template>

    <ng-template #utilities>
      <app-ambient-button />
      <button
        type="button"
        (click)="thoughtDialogs().openQuick()"
        [attr.aria-label]="t.thoughts.listLabel(thoughts.openCount())"
        class="btn-utility shrink-0"
      >
        <svg appIcon="inbox" class="size-4 shrink-0"></svg>
        <span>{{ t.thoughts.list }}</span>
        @if (thoughts.openCount() > 0) {
          <span
            aria-hidden="true"
            class="min-w-5 rounded-full bg-primary px-1.5 text-center text-label-sm leading-5 text-on-primary"
            >{{ thoughts.openCount() }}</span
          >
        }
      </button>
    </ng-template>

    @if (immersive) {
      <!-- Same margins as the header, so the logo stays still when entering and leaving. -->
      <div class="px-gutter py-4 md:px-8">
        <div class="mx-auto flex min-h-11 max-w-6xl items-center justify-between">
          <app-brand role="img" aria-label="AXIS" />
          <button
            type="button"
            (click)="immersiveMode.exit()"
            [attr.aria-label]="f.exitLabel"
            class="btn-utility -mr-3"
          >
            <svg appIcon="minimize-2" class="size-4"></svg>{{ f.exit }}
          </button>
        </div>
      </div>
    }

    <section
      class="flex flex-1 flex-col items-center justify-center px-gutter py-4 md:px-8 md:py-12 low:py-1 flat:!py-2"
    >
      <div [class]="layoutClass()">
        @switch (view()) {
          @case ('setup') {
            <div class="flex w-full grow-[2] basis-0 flex-col items-center justify-end">
              <h1 class="sr-only">{{ t.nav.focus }}</h1>
              @if (!immersive) {
                <div class="w-full md:w-auto">
                  <app-segmented
                    [options]="modeOptions()"
                    [value]="focus.mode()"
                    (valueChange)="focus.setMode($event)"
                    [label]="f.modeLabel"
                    [fill]="true"
                  />
                </div>
              }
              <label class="mt-5 block w-full max-w-md">
                <span class="sr-only">{{ f.intentionLabel }}</span>
                <input
                  type="text"
                  [value]="focus.intention()"
                  (input)="setIntention($event)"
                  (keydown.enter)="focus.start()"
                  [maxLength]="maxIntention"
                  [placeholder]="f.intentionPlaceholder"
                  enterkeyhint="go"
                  class="field text-center"
                />
              </label>
            </div>
            <p
              [class]="timerClass()"
              class="mt-8 select-none tabular-nums low:mt-4 flat:!mt-3"
              data-opening-clock
            >
              {{ focus.clock() }}
            </p>
            <div [class]="belowClass()">
              @if (focus.mode() === 'timer') {
                @if (!immersive) {
                  <div class="mt-6 w-full md:w-auto flat:!mt-0">
                    <app-segmented
                      variant="chips"
                      [options]="durationOptions"
                      [value]="focus.minutes()"
                      (valueChange)="focus.setMinutes($event)"
                      [label]="f.durationLabel"
                      [fill]="true"
                    />
                  </div>
                }
              } @else {
                <p class="mt-4 text-body-md text-secondary flat:!mt-0">
                  {{ focus.mode() === 'quick' ? f.quickHint : f.flowHint }}
                </p>
              }
              <button
                type="button"
                (click)="focus.start()"
                class="btn-primary mt-6 min-h-[52px] w-full px-10 md:mt-8 md:w-auto flat:!mt-4"
              >
                <svg appIcon="play" class="size-4"></svg>{{ f.start }}
              </button>
              @if (!immersive) {
                <div
                  class="mt-6 flex max-w-full justify-center gap-x-1 md:mt-8 md:gap-x-2 flat:!mt-3"
                >
                  <ng-container [ngTemplateOutlet]="utilities" />
                </div>
              }
            </div>
          }

          @case ('running') {
            @if (session; as s) {
              <div class="flex w-full grow-[2] basis-0 flex-col items-center justify-end">
                @if (s.awayFrom !== null) {
                  <div role="status" class="card mb-8 w-full max-w-md p-4 text-left flat:mb-3">
                    <p class="text-label-lg">{{ f.awayTitle(awayFor()) }}</p>
                    <p class="mt-1 text-body-sm text-secondary">{{ f.awayBody }}</p>
                    <div class="mt-3 flex flex-wrap gap-2">
                      <button type="button" (click)="focus.keepAwayTime()" class="btn-secondary">
                        {{ f.keepTime }}
                      </button>
                      <button type="button" (click)="focus.removeAwayTime()" class="btn-quiet">
                        {{ f.removeTime }}
                      </button>
                    </div>
                  </div>
                }
                <p
                  class="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-label-sm text-secondary"
                >
                  @if (s.status === 'paused') {
                    <svg appIcon="pause" class="size-3"></svg>
                  } @else {
                    <span
                      aria-hidden="true"
                      [class]="
                        s.kind === 'break'
                          ? 'size-2 rounded-full border border-secondary'
                          : 'size-2 rounded-full bg-on-surface'
                      "
                    ></span>
                  }
                  {{ chip() }}
                </p>
                @if (s.kind === 'break') {
                  <h1 class="mt-3 text-headline-md">{{ f.breakTitle }}</h1>
                } @else if (s.intention) {
                  <h1
                    class="mt-3 max-w-full break-words text-headline-md"
                    [class.text-secondary]="s.status === 'paused'"
                  >
                    {{ s.intention }}
                  </h1>
                } @else {
                  <h1 class="sr-only">{{ t.nav.focus }}</h1>
                }
              </div>
              <p
                role="timer"
                [class]="timerClass()"
                class="mt-8 select-none tabular-nums low:mt-4 flat:!mt-3"
                [class.text-secondary]="s.status === 'paused'"
              >
                {{ focus.clock() }}
              </p>
              <div [class]="belowClass()">
                @if (focus.progress(); as progress) {
                  <div
                    role="progressbar"
                    [attr.aria-label]="f.progress"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    [attr.aria-valuenow]="round(progress * 100)"
                    class="mt-6 h-1 w-full max-w-sm overflow-hidden rounded-full bg-border"
                  >
                    <div
                      class="h-full rounded-full transition-[width] duration-state-change"
                      [class]="
                        s.status === 'paused' || s.kind === 'break' ? 'bg-secondary' : 'bg-primary'
                      "
                      [style.width.%]="progress * 100"
                    ></div>
                  </div>
                }
                @if (!immersive) {
                  <div class="mt-8 w-full md:mt-10 md:w-auto flat:!mt-6">
                    <ng-container [ngTemplateOutlet]="controls" />
                  </div>
                  <div
                    class="mt-6 flex max-w-full justify-center gap-x-1 md:mt-10 md:gap-x-2 flat:!mt-3"
                  >
                    <ng-container [ngTemplateOutlet]="utilities" />
                  </div>
                }
              </div>
            }
          }

          @case ('focusDone') {
            @if (session; as s) {
              @let popup = focus.finished() === s.id;
              @let quickStarted =
                s.mode === 'quick' && s.targetMs !== null && s.status === 'completed';
              <span
                class="flex size-10 items-center justify-center rounded-full border border-border bg-surface flat:hidden"
                [class.invisible]="popup"
              >
                <svg appIcon="check" class="size-4"></svg>
              </span>
              @if (s.mode === 'flow' || (s.mode === 'quick' && s.targetMs === null)) {
                <p class="mt-4 text-label-sm text-secondary">{{ t.modes[s.mode] }}</p>
              }
              <h1 class="mt-3 text-headline-lg" [class.invisible]="popup">
                {{ quickStarted ? f.started : s.status === 'ended' ? f.ended : f.complete }}
              </h1>
              <p [class]="timerClass()" class="mt-6 select-none tabular-nums flat:!mt-2">
                {{ focus.clock() }}
              </p>
              <!-- Behind the "Session complete" popup only the clock stays: its next steps are the same. -->
              <div class="flex w-full flex-col items-center" [class.invisible]="popup">
                @if (quickStarted) {
                  <p class="mt-4 text-body-lg text-secondary">{{ f.keepGoing }}</p>
                  <div
                    class="mt-8 flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row flat:!mt-4"
                  >
                    <button
                      type="button"
                      (click)="focus.keepGoing()"
                      class="btn-primary min-h-[52px] px-8"
                    >
                      {{ f.keepFocusing }}
                    </button>
                    <button
                      type="button"
                      (click)="focus.done()"
                      class="btn-secondary min-h-[52px] px-6 text-secondary"
                    >
                      {{ f.doneForNow }}
                    </button>
                  </div>
                } @else {
                  @if (s.intention) {
                    <p class="mt-4 max-w-full break-words text-body-lg text-secondary">
                      {{ s.intention }}
                    </p>
                  }
                  <div class="mt-8 flex w-full flex-col items-center gap-3 md:w-auto flat:!mt-3">
                    <app-segmented
                      class="w-full md:w-auto"
                      variant="chips"
                      [options]="breakOptions"
                      [value]="focus.breakMinutes()"
                      (valueChange)="focus.setBreakMinutes($event)"
                      [label]="f.breakLength"
                      [fill]="true"
                    />
                    <div class="flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row">
                      <button
                        type="button"
                        (click)="focus.startBreak()"
                        class="btn-primary min-h-[52px] px-8"
                      >
                        {{ f.startBreak }}
                      </button>
                      @if (s.mode === 'timer' && s.status === 'completed') {
                        <button
                          type="button"
                          (click)="focus.again()"
                          class="btn-secondary min-h-[52px] px-6"
                        >
                          {{ f.keepFocusing }}
                        </button>
                      }
                    </div>
                    <button type="button" (click)="focus.done()" class="btn-quiet">
                      {{ f.doneForNow }}
                    </button>
                  </div>
                }
                @if (thoughts.openCount() > 0) {
                  <button
                    type="button"
                    (click)="thoughtDialogs().openList()"
                    class="btn-quiet mt-4"
                  >
                    <svg appIcon="inbox" class="size-4"></svg
                    >{{ f.reviewThoughts(thoughts.openCount()) }}
                  </button>
                }
              </div>
            }
          }

          @case ('breakDone') {
            <div
              class="flex w-full flex-col items-center"
              [class.invisible]="focus.finished() === session?.id"
            >
              <span
                class="flex size-10 items-center justify-center rounded-full border border-border bg-surface"
              >
                <svg appIcon="check" class="size-4"></svg>
              </span>
              <p class="mt-4 text-label-sm text-secondary">
                {{ f.breakComplete }} · {{ duration(focus.elapsedMs()) }}
              </p>
              <h1 class="mt-2 text-headline-lg">{{ f.readyToFocus }}</h1>
              <div class="mt-8 flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row">
                <button type="button" (click)="focus.start()" class="btn-primary min-h-[52px] px-8">
                  <svg appIcon="play" class="size-4"></svg>{{ f.start }}
                </button>
                <button
                  type="button"
                  (click)="focus.done()"
                  class="btn-secondary min-h-[52px] px-6 text-secondary"
                >
                  {{ f.doneForNow }}
                </button>
              </div>
            </div>
          }
        }
      </div>
    </section>

    @if (immersive && view() === 'running') {
      <div
        class="flex flex-col items-center gap-2 px-gutter pb-[max(1.25rem,env(safe-area-inset-bottom))] md:flex-row md:justify-center md:gap-3 md:pb-6 flat:!flex-row flat:!pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <ng-container [ngTemplateOutlet]="controls" />
        <span aria-hidden="true" class="hidden h-6 w-px bg-border md:block"></span>
        <div class="flex max-w-full justify-center gap-x-1 md:gap-x-3">
          <ng-container [ngTemplateOutlet]="utilities" />
        </div>
      </div>
    }
    @if (immersive && view() === 'setup') {
      <div
        class="flex justify-center gap-x-1 px-gutter md:gap-x-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-6"
      >
        <ng-container [ngTemplateOutlet]="utilities" />
      </div>
    }

    <p class="sr-only" aria-live="polite">{{ announcement() }}</p>

    <app-dialog #endDialog size="sm">
      <h2 [id]="endDialog.titleId" class="text-headline-md">{{ f.endTitle }}</h2>
      <p class="mt-1 text-body-md text-secondary">
        {{ f.currentFocused }}
        <span class="text-on-surface tabular-nums">{{ elapsedClock() }}</span>
      </p>
      <div class="mt-6 flex flex-col gap-2">
        <button type="button" autofocus (click)="confirmEnd()" class="btn-primary w-full">
          {{ f.end }}
        </button>
        <button type="button" (click)="endDialog.close()" class="btn-secondary w-full">
          {{ f.keepFocusing }}
        </button>
      </div>
    </app-dialog>

    <app-thought-dialogs />
  `,
})
export class FocusPage {
  private readonly document = inject(DOCUMENT);
  private readonly endDialog = viewChild.required<Dialog>('endDialog');
  protected readonly thoughtDialogs = viewChild.required(ThoughtDialogs);
  protected readonly i18n = inject(LanguageService);
  protected readonly focus = inject(FocusSessionService);
  protected readonly thoughts = inject(ThoughtsService);
  protected readonly immersiveMode = inject(ImmersiveService);

  protected readonly maxIntention = MAX_INTENTION_LENGTH;
  protected readonly duration = formatDuration;
  protected readonly round = Math.round;

  protected readonly durationOptions: readonly SegmentOption<TimerMinutes>[] = TIMER_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes} min` }),
  );
  protected readonly breakOptions: readonly SegmentOption<BreakMinutes>[] = BREAK_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes} min` }),
  );
  protected readonly modeOptions = computed<readonly SegmentOption<FocusMode>[]>(() => {
    const modes = this.i18n.t().modes;
    return FOCUS_MODES.map((mode) => ({ value: mode, label: modes[mode] }));
  });

  protected readonly view = computed<View>(() => {
    const session = this.focus.session();
    if (!session) return 'setup';
    if (session.status === 'active' || session.status === 'paused') return 'running';
    return session.kind === 'break' ? 'breakDone' : 'focusDone';
  });

  protected readonly timerClass = computed(() =>
    this.immersiveMode.active()
      ? 'text-timer-immersive-mobile md:text-timer-immersive flat:!text-timer-immersive-mobile'
      : 'text-timer-lg-mobile md:text-timer-lg flat:!text-timer-lg-mobile',
  );

  /**
   * Setup and session share one frame, with the clock on the same line in both, so it does not move
   * when a session starts. On a phone held sideways, the clock is on the left and the actions right.
   */
  protected readonly layoutClass = computed(() => {
    const view = this.view();
    if (view !== 'setup' && view !== 'running') {
      return 'flex w-full max-w-xl flex-col items-center text-center';
    }
    const frame = 'flex w-full max-w-xl flex-1 flex-col items-center text-center';
    return this.immersiveMode.active()
      ? frame
      : `${frame} flat:grid flat:max-w-3xl flat:justify-items-center flat:grid-cols-2 flat:grid-rows-[auto_auto] flat:content-center flat:gap-x-10`;
  });

  protected readonly belowClass = computed(() =>
    this.immersiveMode.active()
      ? 'flex w-full grow-[3] basis-0 flex-col items-center'
      : 'flex w-full grow-[3] basis-0 flex-col items-center flat:col-start-2 flat:row-span-2 flat:row-start-1 flat:self-center',
  );

  protected readonly chip = computed(() => {
    const session = this.focus.session();
    if (!session) return '';
    const f = this.i18n.t().focus;
    const length =
      session.targetMs === null
        ? this.i18n.t().modes[session.mode]
        : this.duration(session.targetMs);
    if (session.kind === 'break') return `${f.breakChip} · ${length}`;
    return `${session.status === 'paused' ? f.paused : f.inProgress} · ${length}`;
  });

  protected readonly awayFor = computed(() => {
    const session = this.focus.session();
    return session?.awayFrom ? formatDuration(this.focus.now() - session.awayFrom) : '';
  });

  protected readonly elapsedClock = computed(() => formatClock(this.focus.elapsedMs()));

  /** Spoken by screen readers when the session state changes (not every second). */
  protected readonly announcement = computed(() => {
    const session = this.focus.session();
    const f = this.i18n.t().focus;
    if (!session) return '';
    if (session.status === 'paused') return f.paused;
    if (session.status === 'active') return session.kind === 'break' ? f.breakTitle : f.inProgress;
    if (session.kind === 'break') return f.breakComplete;
    return session.status === 'ended' ? f.ended : f.complete;
  });

  protected setIntention(event: Event): void {
    this.focus.setIntention((event.target as HTMLInputElement).value);
  }

  /** Countdowns ask before ending early; an open-ended session simply finishes. */
  protected requestEnd(): void {
    if (this.focus.session()?.targetMs === null) {
      this.focus.end();
    } else {
      this.endDialog().open();
    }
  }

  protected confirmEnd(): void {
    this.endDialog().close();
    this.focus.end();
  }

  /** Escape leaves immersive mode, unless it is closing a dialog. */
  protected onEscape(): void {
    if (this.immersiveMode.active() && !this.document.querySelector('dialog[open]')) {
      this.immersiveMode.exit();
    }
  }
}
