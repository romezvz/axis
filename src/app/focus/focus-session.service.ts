import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AudioService } from '../core/audio.service';
import { formatClock, minutesToMs } from '../core/format';
import { LanguageService } from '../core/language.service';
import { NotificationService } from '../core/notification.service';
import { PreferencesService } from '../core/preferences.service';
import { isFiniteNumber, isRecord, oneOf, storedSignal } from '../core/storage';
import { HistoryService } from '../history/history.service';
import {
  BreakMinutes,
  FOCUS_MODES,
  FocusMode,
  Session,
  TIMER_MINUTES,
  TimerMinutes,
  continueOpenEnded,
  createSession,
  dueAt,
  dropAwayTime,
  elapsedMs,
  end,
  focusTarget,
  isRecordable,
  keepAwayTime,
  markAway,
  parseSession,
  pause,
  remainingMs,
  resume,
  settle,
} from './session';

/** What is saved: the session (null when idle), the idle form, and when AXIS was last hidden. */
interface FocusState {
  readonly session: Session | null;
  readonly mode: FocusMode;
  readonly minutes: TimerMinutes;
  readonly intention: string;
  readonly hiddenAt: number | null;
}

const TICK_MS = 250;
/** A completion this recent still plays the tone (not one found days later on reopening). */
const CHIME_WINDOW_MS = 10_000;
export const MAX_INTENTION_LENGTH = 120;

/**
 * The single focus session shared by every page and tab. Timestamps are the source of truth
 * (see `session.ts`); the interval only refreshes the readout and checks for completion, so a
 * throttled background tab or a reload never loses or adds time. Every change is saved at once and
 * reaches other tabs through the storage event, so two tabs show one session and record it once.
 */
@Injectable({ providedIn: 'root' })
export class FocusSessionService {
  private readonly document = inject(DOCUMENT);
  private readonly history = inject(HistoryService);
  private readonly preferences = inject(PreferencesService);
  private readonly audio = inject(AudioService);
  private readonly notifications = inject(NotificationService);
  private readonly i18n = inject(LanguageService);
  private readonly store = storedSignal<FocusState>(
    'focus',
    () => this.initialState(),
    (raw) => parseState(raw, this.initialState()),
  );

  readonly now = signal(Date.now());
  /**
   * Id of the session that just ran out while AXIS was open, for the completion popup. Not set
   * when the user ends a session by hand, nor for one that ran out while AXIS was closed.
   */
  readonly finished = signal<string | null>(null);
  readonly session = computed(() => this.store.value().session);
  readonly mode = computed(() => this.store.value().mode);
  readonly minutes = computed(() => this.store.value().minutes);
  readonly intention = computed(() => this.store.value().intention);

  readonly elapsedMs = computed(() => {
    const session = this.session();
    return session ? elapsedMs(session, this.now()) : 0;
  });
  readonly remainingMs = computed(() => {
    const session = this.session();
    return session ? remainingMs(session, this.now()) : null;
  });
  /** 0 to 1 for countdowns; null for open-ended sessions. */
  readonly progress = computed(() => {
    const session = this.session();
    if (!session?.targetMs) return null;
    return Math.min(1, this.elapsedMs() / session.targetMs);
  });
  /** The big readout: time left for a countdown, time run for an open-ended session. */
  readonly clock = computed(() => {
    const session = this.session();
    if (!session) {
      const target = focusTarget(this.mode(), this.minutes());
      return formatClock(target ?? 0);
    }
    const remaining = this.remainingMs();
    return remaining === null || session.status === 'completed' || session.status === 'ended'
      ? formatClock(this.elapsedMs())
      : formatClock(remaining, true);
  });
  /** Readout for the tab title while a session or break runs; null otherwise. */
  readonly titleClock = computed(() => {
    const session = this.session();
    return session && (session.status === 'active' || session.status === 'paused')
      ? this.clock()
      : null;
  });

  constructor() {
    const settled = this.reconcile(this.store.value(), Date.now(), false);
    if (settled !== this.store.value()) this.store.set(settled);

    // Defaults changed in Settings apply to the idle form.
    effect(() => {
      const { defaultMode, defaultMinutes } = this.preferences.value();
      untracked(() => {
        const state = this.store.value();
        // Skip no-op writes, so "Clear all data" leaves storage empty.
        if (!state.session && (state.mode !== defaultMode || state.minutes !== defaultMinutes)) {
          this.store.update((state) => ({ ...state, mode: defaultMode, minutes: defaultMinutes }));
        }
      });
    });

    // Tick only while the clock runs.
    let interval: ReturnType<typeof setInterval> | undefined;
    effect(() => {
      const running = this.session()?.status === 'active';
      clearInterval(interval);
      interval = running ? setInterval(() => this.tick(), TICK_MS) : undefined;
      untracked(() => this.now.set(Date.now()));
    });

    // One timeout at the exact end time. Background tabs throttle repeating intervals hard, but a
    // single fresh timeout still fires close to time, so the end chime and notification are not late.
    let due: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      const session = this.session();
      const end = session ? dueAt(session) : null;
      clearTimeout(due);
      due =
        end === null
          ? undefined
          : setTimeout(() => this.tick(), Math.max(0, end - Date.now()) + 20);
    });

    const markHidden = () =>
      this.store.update((state) => ({ ...state, hiddenAt: state.hiddenAt ?? Date.now() }));
    const onVisibility = () =>
      this.document.visibilityState === 'hidden' ? markHidden() : this.tick();
    this.document.addEventListener('visibilitychange', onVisibility);
    this.document.defaultView?.addEventListener('pagehide', markHidden);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(interval);
      clearTimeout(due);
      this.document.removeEventListener('visibilitychange', onVisibility);
      this.document.defaultView?.removeEventListener('pagehide', markHidden);
    });
  }

  setMode(mode: FocusMode): void {
    this.store.update((state) => ({ ...state, mode }));
  }

  setMinutes(minutes: TimerMinutes): void {
    this.store.update((state) => ({ ...state, minutes }));
  }

  setIntention(intention: string): void {
    this.store.update((state) => ({
      ...state,
      intention: intention.slice(0, MAX_INTENTION_LENGTH),
    }));
  }

  start(): void {
    this.audio.unlock();
    const { mode, minutes, intention } = this.store.value();
    this.setSession(
      createSession('focus', mode, intention, focusTarget(mode, minutes), Date.now()),
    );
  }

  startBreak(minutes: BreakMinutes): void {
    this.audio.unlock();
    const previous = this.session();
    this.setSession(
      createSession(
        'break',
        previous?.mode ?? this.mode(),
        previous?.intention ?? '',
        minutesToMs(minutes),
        Date.now(),
      ),
    );
  }

  pause(): void {
    this.transform((session, now) => pause(session, now));
  }

  resume(): void {
    this.audio.unlock();
    this.transform((session, now) => resume(session, now));
  }

  /** Ends by hand. A focus session is recorded when `save` is true and it lasted 10 seconds. */
  end(save: boolean): void {
    const session = this.session();
    if (!session) return;
    const ended = end(session, Date.now());
    if (save) this.record(ended);
    this.setSession(session.kind === 'break' ? null : ended);
  }

  discard(): void {
    this.setSession(null);
  }

  /** After a completed or ended session: back to the idle form, intention kept. */
  done(): void {
    this.setSession(null);
  }

  /** Quick Start completed: keep the same session going, open-ended. */
  keepGoing(): void {
    this.audio.unlock();
    this.transform((session, now) => continueOpenEnded(session, now));
  }

  /** Timer completed: another session with the same mode, length and intention. */
  again(): void {
    const session = this.session();
    if (session) this.setIntention(session.intention);
    this.start();
  }

  keepAwayTime(): void {
    this.transform((session) => keepAwayTime(session));
  }

  removeAwayTime(): void {
    this.transform((session) => dropAwayTime(session));
  }

  reset(): void {
    this.store.reset();
  }

  private tick(): void {
    const now = Date.now();
    this.now.set(now);
    const state = this.store.value();
    const next = this.reconcile(state, now, true);
    if (next !== state) this.store.set(next);
  }

  /**
   * Brings a saved state up to date: completes a countdown that ran out (at its exact end time,
   * recording it) and flags an open-ended session that ran while AXIS was hidden for long.
   */
  private reconcile(state: FocusState, now: number, live: boolean): FocusState {
    let session = state.session;
    let hiddenAt = state.hiddenAt;
    const visible = this.document.visibilityState !== 'hidden';
    if (hiddenAt !== null && visible) {
      if (session) session = markAway(session, hiddenAt, now);
      hiddenAt = null;
    }
    if (session) {
      const settled = settle(session, now);
      if (settled !== session) {
        this.record(settled);
        if (live && settled.endedAt !== null && now - settled.endedAt < CHIME_WINDOW_MS) {
          this.chime();
          this.notify(settled);
          this.finished.set(settled.id);
        }
      }
      session = settled;
    }
    return session === state.session && hiddenAt === state.hiddenAt
      ? state
      : { ...state, session, hiddenAt };
  }

  private transform(fn: (session: Session, now: number) => Session): void {
    const session = this.session();
    if (session) this.setSession(fn(session, Date.now()));
  }

  private setSession(session: Session | null): void {
    this.now.set(Date.now());
    this.store.update((state) => ({
      ...state,
      session,
      intention: session?.kind === 'focus' ? session.intention : state.intention,
    }));
  }

  private record(session: Session): void {
    if (!isRecordable(session, session.endedAt ?? Date.now())) return;
    this.history.record({
      id: session.id,
      mode: session.mode,
      intention: session.intention,
      focusedMs: elapsedMs(session, session.endedAt ?? Date.now()),
      startedAt: session.startedAt,
      endedAt: session.endedAt ?? Date.now(),
    });
  }

  private chime(): void {
    if (this.preferences.value().completionSound) this.audio.chime();
  }

  /** A system notification, only when AXIS is not in front of the user. */
  private notify(session: Session): void {
    if (!this.preferences.value().notifications) return;
    if (this.document.visibilityState === 'visible' && this.document.hasFocus()) return;
    const n = this.i18n.t().notify;
    if (session.kind === 'break') void this.notifications.show(n.breakTitle, n.breakBody);
    else if (session.mode === 'quick') void this.notifications.show(n.quickTitle, n.quickBody);
    else void this.notifications.show(n.focusTitle, session.intention || n.focusBody);
  }

  private initialState(): FocusState {
    const { defaultMode, defaultMinutes } = this.preferences.value();
    return {
      session: null,
      mode: defaultMode,
      minutes: defaultMinutes,
      intention: '',
      hiddenAt: null,
    };
  }
}

function parseState(raw: unknown, fallback: FocusState): FocusState | null {
  if (!isRecord(raw)) return null;
  return {
    session: parseSession(raw['session']),
    mode: oneOf(raw['mode'], FOCUS_MODES) ? raw['mode'] : fallback.mode,
    minutes: oneOf(raw['minutes'], TIMER_MINUTES) ? raw['minutes'] : fallback.minutes,
    intention:
      typeof raw['intention'] === 'string'
        ? raw['intention'].slice(0, MAX_INTENTION_LENGTH)
        : fallback.intention,
    hiddenAt: isFiniteNumber(raw['hiddenAt']) ? raw['hiddenAt'] : null,
  };
}
