import { DOCUMENT } from '@angular/common';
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
import { DialRow, LiveDial } from './dial-row';
import { breakDials, breakMinutesOf, dialKey, focusChoice, focusDials } from './dials';
import { FocusSessionService, MAX_INTENTION_LENGTH } from './focus-session.service';
import { dueAt } from './session';

/** `ready` is the setup again, right after a break. */
type View = 'setup' | 'ready' | 'running' | 'done';

/**
 * Focus experience. One frame for every moment, so nothing jumps: the task, the row of dials, one
 * line of text, the main action and, under it, the quiet ones. Setup picks a dial; a session keeps
 * only that one; at the end the row offers the breaks. Immersive mode is this same frame without
 * header or footer and with a bigger dial.
 */
@Component({
  selector: 'app-focus-page',
  imports: [Icon, Brand, Dialog, DialRow, AmbientButton, ThoughtDialogs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col', '(document:keydown.escape)': 'onEscape()' },
  template: `
    @let t = i18n.t();
    @let f = t.focus;
    @let session = focus.session();
    @let immersive = immersiveMode.active();
    @let now = view();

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

    <section class="frame" [class.immersive]="immersive">
      <div class="above" [class.invisible]="popup()">
        @if (now === 'setup' || now === 'ready') {
          <h1 class="sr-only">{{ now === 'ready' ? f.readyToFocus : t.nav.focus }}</h1>
          <label class="task grid cursor-text" [class]="taskSize()">
            <span class="sr-only">{{ f.intentionLabel }}</span>
            <!-- The same text underneath gives the field its height. -->
            <span aria-hidden="true" class="invisible col-start-1 row-start-1 whitespace-pre-wrap"
              >{{ focus.intention() || f.intentionPlaceholder }}&#8203;</span
            >
            <textarea
              rows="1"
              [value]="focus.intention()"
              (input)="setIntention($event)"
              (keydown.enter)="onEnter($event)"
              [maxLength]="maxIntention"
              [placeholder]="f.intentionPlaceholder"
              enterkeyhint="go"
              class="col-start-1 row-start-1 resize-none overflow-hidden border-0 bg-transparent p-0 text-center outline-none placeholder:text-muted placeholder:opacity-100 placeholder:[text-wrap:balance] focus:ring-0"
              [style.font]="'inherit'"
              [style.letter-spacing]="'inherit'"
            ></textarea>
          </label>
        } @else {
          <h1
            class="task whitespace-pre-wrap transition-colors duration-500"
            [class]="taskSize()"
            [class.text-secondary]="session?.status === 'paused' || !named()"
          >
            {{ title() }}
          </h1>
        }
      </div>

      <app-dial-row
        class="row"
        [options]="options()"
        [value]="dial()"
        [live]="live()"
        [label]="now === 'done' ? f.breakLength : f.durationLabel"
        (picked)="pick($event)"
        data-opening-dial
      />
      @if (now === 'running') {
        <p role="timer" class="sr-only">{{ focus.clock() }}</p>
        @if (focus.progress(); as progress) {
          <div
            role="progressbar"
            [attr.aria-label]="f.progress"
            aria-valuemin="0"
            aria-valuemax="100"
            [attr.aria-valuenow]="round(progress * 100)"
            class="sr-only"
          ></div>
        }
      }

      <div class="below" [class.invisible]="popup()">
        <p
          [attr.role]="session?.awayFrom ? 'status' : null"
          class="flex min-h-5 max-w-md items-center text-balance text-body-md text-secondary"
          data-hint
        >
          {{ hint() }}
        </p>
        <!-- The first button stays the same one from setup to pause, so it keeps the focus. -->
        <div class="actions">
          <button type="button" (click)="act()" class="btn-primary main" data-act>
            @if (main().icon; as icon) {
              <svg [appIcon]="icon" class="size-4 shrink-0"></svg>
            }
            {{ main().label }}
          </button>
          @if (now === 'running') {
            @if (session?.awayFrom) {
              <button type="button" (click)="focus.removeAwayTime()" class="btn-secondary">
                {{ f.removeTime }}
              </button>
            } @else if (session?.kind === 'break') {
              <button type="button" (click)="focus.end()" class="btn-secondary">
                {{ f.skipBreak }}
              </button>
            } @else {
              <button type="button" (click)="requestEnd()" class="btn-secondary">
                {{ f.end }}
              </button>
            }
          } @else if (
            now === 'done' && session?.mode === 'timer' && session?.status === 'completed'
          ) {
            <button type="button" (click)="focus.again()" class="btn-secondary">
              {{ f.again }}
            </button>
          }
        </div>
        <div class="flex max-w-full flex-wrap justify-center gap-x-1 px-2 md:gap-x-2">
          @if (now === 'done') {
            <button type="button" (click)="focus.done()" class="btn-quiet">
              {{ f.doneForNow }}
            </button>
          } @else {
            <app-ambient-button />
          }
          @if (now !== 'done' || thoughts.openCount() > 0) {
            <button
              type="button"
              (click)="now === 'done' ? thoughtDialogs().openList() : thoughtDialogs().openQuick()"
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
          }
        </div>
      </div>
    </section>

    <p class="sr-only" aria-live="polite">{{ announcement() }}</p>

    <app-dialog #endDialog size="sm">
      <h2 [id]="endDialog.titleId" class="text-center text-headline-lg">{{ f.endTitle }}</h2>
      <p class="mt-2 text-center text-body-md text-secondary">
        {{ f.currentFocused }}
        <span class="text-on-surface tabular-nums">{{ elapsedClock() }}</span>
      </p>
      <div class="mt-6 flex flex-col gap-2 flat:!mt-4 flat:flex-row flat:[&>*]:flex-1">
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
  styles: `
    /*
     * The dial takes what the screen has left once everything else is placed. In svh, so it does
     * not change while a mobile browser hides its toolbar.
     */
    .frame {
      --dial: clamp(136px, min(68vw, 100svh - 414px), 480px);
      --pitch: calc(var(--dial) * 1.08);
      --gap: clamp(12px, 2.6svh, 28px);
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      text-align: center;
    }
    .immersive {
      --dial: clamp(136px, min(76vw, 100svh - 372px), 560px);
    }
    /* Above and below share the free space, so the dial stays put whatever they hold. */
    .above,
    .below {
      display: flex;
      width: 100%;
      flex-direction: column;
      align-items: center;
      flex: 2 0 0;
      padding-inline: clamp(16px, 20vw - 48px, 24px);
    }
    .above {
      justify-content: flex-end;
      padding-bottom: var(--gap);
    }
    .below {
      flex-grow: 3;
      gap: 4px;
      padding-top: calc(var(--gap) * 0.6);
    }
    .task {
      width: 100%;
      max-width: 900px;
      overflow-wrap: anywhere;
      font-weight: 500;
      line-height: 1.12;
      letter-spacing: -0.035em;
      font-size: clamp(27px, 8vw, 34px);
    }
    .task.mid {
      font-size: 23px;
      letter-spacing: -0.028em;
    }
    .task.small {
      font-size: 19px;
      line-height: 1.2;
      letter-spacing: -0.02em;
    }
    .actions {
      display: grid;
      width: 100%;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 8px;
      margin-top: calc(var(--gap) * 0.7);
    }
    .actions > * {
      min-height: 52px;
      padding-inline: 10px;
      line-height: 1.2;
    }
    @media (min-width: 768px) {
      .frame {
        --dial: clamp(180px, min(52vw, 100svh - 440px), 520px);
      }
      .immersive {
        --dial: clamp(180px, min(60vw, 100svh - 380px), 680px);
      }
      .task {
        font-size: 42px;
      }
      .task.mid {
        font-size: 32px;
      }
      .task.small {
        font-size: 25px;
      }
      .actions {
        width: auto;
        grid-auto-columns: auto;
        gap: 12px;
      }
      .actions > * {
        min-width: 148px;
        padding-inline: 28px;
      }
      .actions > .main:only-child {
        min-width: 200px;
      }
    }
    @media (min-width: 1024px) {
      .frame {
        --dial: clamp(180px, min(34vw, 100svh - 440px), 540px);
        --pitch: calc(var(--dial) * 1.2);
      }
      .immersive {
        --dial: clamp(180px, min(50vw, 100svh - 396px), 720px);
      }
      .task {
        font-size: clamp(42px, 3.4vw, 52px);
      }
    }
    /* A phone held sideways: the dial on the left, the task and the actions on the right. */
    @media (orientation: landscape) and (max-height: 500px) and (min-width: 560px) {
      .frame {
        --dial: min(100svh - 116px, 36vw);
        --pitch: calc(var(--dial) * 1.08);
        --gap: 12px;
        display: grid;
        grid-template: 1fr auto / 1fr 1fr;
        align-items: center;
        padding-bottom: 8px;
      }
      .row {
        grid-area: 1 / 1 / 3 / 2;
        min-width: 0;
      }
      .above {
        grid-area: 1 / 2;
        align-self: end;
      }
      .below {
        grid-area: 2 / 2;
        align-self: start;
        padding-top: 0;
      }
      .task {
        font-size: 26px;
      }
      .task.mid {
        font-size: 21px;
      }
      .task.small {
        font-size: 17px;
      }
      .actions {
        width: 100%;
        grid-auto-columns: minmax(0, 1fr);
        gap: 8px;
      }
      .actions > * {
        min-width: 0 !important;
        padding-inline: 10px;
      }
    }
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
  protected readonly round = Math.round;

  protected readonly view = computed<View>(() => {
    const session = this.focus.session();
    if (!session) return 'setup';
    if (session.status === 'active' || session.status === 'paused') return 'running';
    return session.kind === 'break' ? 'ready' : 'done';
  });

  /** The "Session complete" popup is open: behind it only the finished dial stays. */
  protected readonly popup = computed(() => {
    const finished = this.focus.finished();
    return finished !== null && finished === this.focus.session()?.id;
  });

  /** Quick Start ran its five minutes: the question is whether to go on, not which break to take. */
  private readonly quickDone = computed(() => {
    const session = this.focus.session();
    return (
      this.view() === 'done' &&
      session?.mode === 'quick' &&
      session.targetMs !== null &&
      session.status === 'completed'
    );
  });

  /** The dial that runs or has just finished; null while there is something to choose. */
  protected readonly live = computed<LiveDial | null>(() => {
    const session = this.focus.session();
    const running = this.view() === 'running';
    if (!session || !(running || this.popup() || this.quickDone())) return null;
    const left = running ? this.focus.remainingMs() : null;
    return {
      minutes: ((left ?? this.focus.elapsedMs()) / 60_000) % 60,
      clock: this.focus.clock(),
      paused: session.status === 'paused',
    };
  });

  private readonly breaks = computed(() => {
    const session = this.focus.session();
    return this.live() ? session?.kind === 'break' : this.view() === 'done';
  });
  protected readonly options = computed(() =>
    this.breaks() ? breakDials() : focusDials(this.i18n.t().modes),
  );
  protected readonly dial = computed(() => {
    const session = this.focus.session();
    if (session && this.live()) return dialKey(session);
    return this.breaks()
      ? `break-${this.focus.breakMinutes()}`
      : this.focus.mode() === 'timer'
        ? `${this.focus.minutes()}`
        : this.focus.mode();
  });

  protected readonly named = computed(() => {
    const session = this.focus.session();
    return session?.kind === 'break' || !!session?.intention;
  });
  /** The task all along; without one, what AXIS is about. */
  protected readonly title = computed(() => {
    const session = this.focus.session();
    const t = this.i18n.t();
    if (session?.kind === 'break') return t.focus.breakTitle;
    return session?.intention || t.tagline;
  });
  protected readonly taskSize = computed(() => {
    const editing = this.view() === 'setup' || this.view() === 'ready';
    const length = (editing ? this.focus.intention() : this.title()).length;
    return length > 76 ? 'small' : length > 38 ? 'mid' : '';
  });

  /** The line under the dial: the one thing worth knowing now. */
  protected readonly hint = computed(() => {
    const session = this.focus.session();
    const t = this.i18n.t();
    const f = t.focus;
    const focused = formatDuration(this.focus.elapsedMs());
    switch (this.view()) {
      case 'setup':
        return this.focus.mode() === 'quick'
          ? f.quickHint
          : this.focus.mode() === 'flow'
            ? f.flowHint
            : '';
      case 'ready':
        return `${f.breakComplete}. ${f.readyToFocus}`;
      case 'done':
        return this.quickDone()
          ? `${f.started} ${f.keepGoing}`
          : `${session?.status === 'ended' ? f.ended : f.complete} ${focused}.`;
      case 'running': {
        if (!session) return '';
        if (session.awayFrom !== null) {
          return `${f.awayTitle(formatDuration(this.focus.now() - session.awayFrom))} ${f.awayBody}`;
        }
        if (session.status === 'paused') return f.paused;
        const due = dueAt(session);
        if (due === null) return t.modes.flow;
        const time = this.time().format(due);
        return session.kind === 'break' ? f.backAt(time) : f.endsAt(time);
      }
    }
  });
  private readonly time = computed(
    () =>
      new Intl.DateTimeFormat(this.i18n.locale(), {
        // 8:05 PM in English, 20:05 or 08:05 elsewhere.
        hour: this.i18n.lang() === 'en' ? 'numeric' : '2-digit',
        minute: '2-digit',
      }),
  );

  /** The main action of each moment: what it says and what it does. */
  protected readonly main = computed<{
    label: string;
    icon: 'play' | 'pause' | null;
    run: () => void;
  }>(() => {
    const session = this.focus.session();
    const f = this.i18n.t().focus;
    switch (this.view()) {
      case 'setup':
      case 'ready':
        return { label: f.start, icon: 'play', run: () => this.focus.start() };
      case 'done':
        return this.quickDone()
          ? { label: f.keepFocusing, icon: null, run: () => this.focus.keepGoing() }
          : {
              label: f.startBreak(this.focus.breakMinutes()),
              icon: null,
              run: () => this.focus.startBreak(),
            };
      case 'running':
        if (session?.awayFrom) {
          return { label: f.keepTime, icon: null, run: () => this.focus.keepAwayTime() };
        }
        return session?.status === 'paused'
          ? { label: f.resume, icon: 'play', run: () => this.focus.resume() }
          : { label: f.pause, icon: 'pause', run: () => this.focus.pause() };
    }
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

  protected act(): void {
    this.main().run();
  }

  protected pick(key: string): void {
    const minutes = breakMinutesOf(key);
    if (minutes) return this.focus.setBreakMinutes(minutes);
    const choice = focusChoice(key);
    if (choice.minutes) this.focus.setMinutes(choice.minutes);
    this.focus.setMode(choice.mode);
    // Choosing the next one leaves the finished break behind.
    if (this.view() === 'ready') this.focus.done();
  }

  /** One line: a pasted text loses its line breaks. */
  protected setIntention(event: Event): void {
    const field = event.target as HTMLTextAreaElement;
    const text = field.value.replace(/\s*\n\s*/g, ' ');
    if (text !== field.value) field.value = text;
    this.focus.setIntention(text);
  }

  protected onEnter(event: Event): void {
    event.preventDefault();
    // The Enter that accepts a suggestion while composing is not a start.
    if (!(event as KeyboardEvent).isComposing) this.focus.start();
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
