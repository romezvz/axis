import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { AmbientButton } from '../ambient/ambient-button';
import { formatClock, formatDuration } from '../core/format';
import { Icon } from '../core/icon';
import { ImmersiveService } from '../core/immersive.service';
import { LanguageService } from '../core/language.service';
import { PreferencesService } from '../core/preferences.service';
import { ThoughtDialogs } from '../thoughts/thought-dialogs';
import { ThoughtsService } from '../thoughts/thoughts.service';
import { Dialog } from '../ui/dialog';
import { SegmentOption, Segmented } from '../ui/segmented';
import { FocusSessionService, MAX_INTENTION_LENGTH } from './focus-session.service';
import {
  BREAK_MINUTES,
  BreakMinutes,
  FOCUS_MODES,
  FocusMode,
  MIN_RECORDED_MS,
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
  imports: [NgTemplateOutlet, Segmented, Icon, Dialog, AmbientButton, ThoughtDialogs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col', '(document:keydown.escape)': 'onEscape()' },
  template: `
    @let t = i18n.t();
    @let f = t.focus;
    @let session = focus.session();
    @let immersive = immersiveMode.active();

    <ng-template #controls>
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
          <button type="button" (click)="focus.end(false)" class="btn-secondary min-h-[52px] px-6">
            {{ f.skipBreak }}
          </button>
        } @else {
          <button
            type="button"
            (click)="requestEnd()"
            class="btn-secondary min-h-[52px] px-6 text-secondary hover:text-on-surface"
          >
            <svg appIcon="square" class="size-4"></svg>{{ f.end }}
          </button>
        }
      }
    </ng-template>

    <ng-template #thoughtsButton>
      <button
        type="button"
        (click)="thoughtDialogs().openList()"
        [attr.aria-label]="t.thoughts.listLabel(thoughts.openCount())"
        class="btn-utility"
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

    <ng-template #utilities>
      <app-ambient-button />
      <button type="button" (click)="thoughtDialogs().openQuick()" class="btn-utility">
        <svg appIcon="plus" class="size-4 shrink-0"></svg>
        <span class="truncate">{{ t.thoughts.quick }}</span>
      </button>
    </ng-template>

    @if (immersive) {
      <div class="flex items-center justify-between px-5 pt-5 md:px-16 md:pt-6">
        <img
          src="/assets/axis-symbol-light.svg"
          alt="AXIS"
          width="24"
          height="24"
          class="size-6 rounded-sm dark:hidden"
        />
        <img
          src="/assets/axis-symbol-dark.svg"
          alt="AXIS"
          width="24"
          height="24"
          class="hidden size-6 rounded-sm dark:block"
        />
        <div class="flex items-center gap-2">
          <ng-container [ngTemplateOutlet]="thoughtsButton" />
          <button
            type="button"
            (click)="immersiveMode.exit()"
            [attr.aria-label]="f.exitLabel"
            class="btn-utility"
          >
            <svg appIcon="minimize-2" class="size-4"></svg>{{ f.exit }}
          </button>
        </div>
      </div>
    }

    <section class="flex flex-1 flex-col items-center justify-center px-5 py-8 md:px-8 md:py-12">
      <div class="flex w-full max-w-xl flex-col items-center text-center">
        @switch (view()) {
          @case ('setup') {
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
            <p [class]="timerClass()" class="mt-8 select-none tabular-nums">{{ focus.clock() }}</p>
            @if (focus.mode() === 'timer') {
              @if (!immersive) {
                <div class="mt-6 w-full md:w-auto">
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
              <p class="mt-4 text-body-md text-secondary">
                {{ focus.mode() === 'quick' ? f.quickHint : f.flowHint }}
              </p>
            }
            <button
              type="button"
              (click)="focus.start()"
              class="btn-primary mt-8 min-h-[52px] px-10"
            >
              <svg appIcon="play" class="size-4"></svg>{{ f.start }}
            </button>
            @if (!immersive) {
              <div class="mt-8 flex flex-wrap justify-center gap-3">
                <ng-container [ngTemplateOutlet]="utilities" />
                <ng-container [ngTemplateOutlet]="thoughtsButton" />
              </div>
            }
          }

          @case ('running') {
            @if (session; as s) {
              @if (s.awayFrom !== null) {
                <div role="status" class="card mb-8 w-full max-w-md p-4 text-left">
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
              <p
                role="timer"
                [class]="timerClass()"
                class="mt-8 select-none tabular-nums"
                [class.text-secondary]="s.status === 'paused'"
              >
                {{ focus.clock() }}
              </p>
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
                <div class="mt-10 flex flex-wrap justify-center gap-3">
                  <ng-container [ngTemplateOutlet]="controls" />
                </div>
                <div class="mt-10 flex flex-wrap justify-center gap-3">
                  <ng-container [ngTemplateOutlet]="utilities" />
                  <ng-container [ngTemplateOutlet]="thoughtsButton" />
                </div>
              }
            }
          }

          @case ('focusDone') {
            @if (session; as s) {
              @let quickStarted =
                s.mode === 'quick' && s.targetMs !== null && s.status === 'completed';
              <span
                class="flex size-10 items-center justify-center rounded-full border border-border bg-surface"
              >
                <svg appIcon="check" class="size-4"></svg>
              </span>
              @if (s.mode === 'flow' || (s.mode === 'quick' && s.targetMs === null)) {
                <p class="mt-4 text-label-sm text-secondary">{{ t.modes[s.mode] }}</p>
              }
              <h1 class="mt-3 text-headline-lg">
                {{ quickStarted ? f.started : s.status === 'ended' ? f.ended : f.complete }}
              </h1>
              <p [class]="timerClass()" class="mt-6 select-none tabular-nums">
                {{ focus.clock() }}
              </p>
              @if (quickStarted) {
                <p class="mt-4 text-body-lg text-secondary">{{ f.keepGoing }}</p>
                <div class="mt-8 flex flex-wrap justify-center gap-3">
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
                <div class="mt-8 flex flex-col items-center gap-3">
                  <app-segmented
                    variant="chips"
                    [options]="breakOptions"
                    [value]="breakMinutes()"
                    (valueChange)="breakMinutes.set($event)"
                    [label]="f.breakLength"
                  />
                  <div class="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      (click)="focus.startBreak(breakMinutes())"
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
                <button type="button" (click)="thoughtDialogs().openList()" class="btn-quiet mt-4">
                  <svg appIcon="inbox" class="size-4"></svg
                  >{{ f.reviewThoughts(thoughts.openCount()) }}
                </button>
              }
            }
          }

          @case ('breakDone') {
            <span
              class="flex size-10 items-center justify-center rounded-full border border-border bg-surface"
            >
              <svg appIcon="check" class="size-4"></svg>
            </span>
            <p class="mt-4 text-label-sm text-secondary">
              {{ f.breakComplete }} · {{ duration(focus.elapsedMs()) }}
            </p>
            <h1 class="mt-2 text-headline-lg">{{ f.readyToFocus }}</h1>
            <div class="mt-8 flex flex-wrap justify-center gap-3">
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
          }
        }
      </div>
    </section>

    @if (immersive && view() === 'running') {
      <div
        class="grid grid-cols-2 gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:flex md:items-center md:justify-center md:gap-3 md:pb-6 [&>*]:min-w-0 max-[359px]:[&_.truncate]:sr-only"
      >
        <ng-container [ngTemplateOutlet]="controls" />
        <span aria-hidden="true" class="hidden h-6 w-px bg-border md:block"></span>
        <ng-container [ngTemplateOutlet]="utilities" />
      </div>
    }
    @if (immersive && view() === 'setup') {
      <div
        class="flex flex-wrap justify-center gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-6"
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
      @if (tooShort()) {
        <p class="mt-2 text-body-sm text-secondary">{{ f.tooShort }}</p>
      }
      <div class="mt-6 flex flex-col gap-2">
        <button type="button" autofocus (click)="confirmEnd(true)" class="btn-primary w-full">
          {{ tooShort() ? f.endWithoutSaving : f.endAndSave }}
        </button>
        <button type="button" (click)="endDialog.close()" class="btn-secondary w-full">
          {{ f.keepFocusing }}
        </button>
      </div>
      @if (!tooShort()) {
        <div class="mt-4 border-t border-border pt-2 text-center">
          <button type="button" (click)="discard()" class="btn-quiet">{{ f.discard }}</button>
        </div>
      }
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
  private readonly preferences = inject(PreferencesService);

  protected readonly maxIntention = MAX_INTENTION_LENGTH;
  protected readonly duration = formatDuration;
  protected readonly round = Math.round;
  protected readonly breakMinutes = signal<BreakMinutes>(
    this.preferences.value().defaultBreakMinutes,
  );

  protected readonly durationOptions: readonly SegmentOption<TimerMinutes>[] = TIMER_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes}m` }),
  );
  protected readonly breakOptions: readonly SegmentOption<BreakMinutes>[] = BREAK_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes}m` }),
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
      ? 'text-timer-immersive-mobile md:text-timer-immersive'
      : 'text-timer-lg-mobile md:text-timer-lg',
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
  protected readonly tooShort = computed(() => this.focus.elapsedMs() < MIN_RECORDED_MS);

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
      this.focus.end(true);
    } else {
      this.endDialog().open();
    }
  }

  protected confirmEnd(save: boolean): void {
    this.endDialog().close();
    this.focus.end(save);
  }

  protected discard(): void {
    this.endDialog().close();
    this.focus.discard();
  }

  /** Escape leaves immersive mode, unless it is closing a dialog. */
  protected onEscape(): void {
    if (this.immersiveMode.active() && !this.document.querySelector('dialog[open]')) {
      this.immersiveMode.exit();
    }
  }
}
