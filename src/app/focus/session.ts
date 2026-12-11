import { minutesToMs } from '../core/format';
import { createId, isFiniteNumber, isRecord, oneOf } from '../core/storage';

export const FOCUS_MODES = ['quick', 'timer', 'flow'] as const;
export type FocusMode = (typeof FOCUS_MODES)[number];

export const TIMER_MINUTES = [15, 25, 45, 60, 90] as const;
export type TimerMinutes = (typeof TIMER_MINUTES)[number];

export const BREAK_MINUTES = [5, 10, 15] as const;
export type BreakMinutes = (typeof BREAK_MINUTES)[number];

export const QUICK_START_MINUTES = 5;

/** Shorter focus sessions are not written to the history. */
export const MIN_RECORDED_MS = 10_000;

/** An open-ended session left running while AXIS was hidden this long asks whether to keep that time. */
export const AWAY_THRESHOLD_MS = 30 * 60_000;

export type SessionKind = 'focus' | 'break';
export type SessionStatus = 'active' | 'paused' | 'completed' | 'ended';

/**
 * One focus session or break. Time is never counted by a ticking interval: `accumulatedMs` holds
 * the time already run, and `resumedAt` the timestamp the current run started (null while paused),
 * so the elapsed time is always exact, across tab switches, reloads and other tabs.
 */
export interface Session {
  readonly id: string;
  readonly kind: SessionKind;
  readonly mode: FocusMode;
  readonly intention: string;
  /** Duration of a countdown; null for an open-ended session (Flow, or Quick Start kept going). */
  readonly targetMs: number | null;
  readonly startedAt: number;
  readonly resumedAt: number | null;
  readonly accumulatedMs: number;
  readonly status: SessionStatus;
  readonly endedAt: number | null;
  /** Set when an open-ended session ran while AXIS was hidden for long: when it was last seen. */
  readonly awayFrom: number | null;
}

export function createSession(
  kind: SessionKind,
  mode: FocusMode,
  intention: string,
  targetMs: number | null,
  now: number,
): Session {
  return {
    id: createId(),
    kind,
    mode,
    intention: intention.trim(),
    targetMs,
    startedAt: now,
    resumedAt: now,
    accumulatedMs: 0,
    status: 'active',
    endedAt: null,
    awayFrom: null,
  };
}

export function focusTarget(mode: FocusMode, timerMinutes: number): number | null {
  if (mode === 'flow') return null;
  return minutesToMs(mode === 'quick' ? QUICK_START_MINUTES : timerMinutes);
}

/** Time run so far, pauses excluded, never beyond the target. */
export function elapsedMs(session: Session, now: number): number {
  const running = session.resumedAt === null ? 0 : Math.max(0, now - session.resumedAt);
  const elapsed = session.accumulatedMs + running;
  return session.targetMs === null ? elapsed : Math.min(elapsed, session.targetMs);
}

export function remainingMs(session: Session, now: number): number | null {
  return session.targetMs === null ? null : session.targetMs - elapsedMs(session, now);
}

/** When a running countdown reaches zero. */
export function dueAt(session: Session): number | null {
  if (session.status !== 'active' || session.resumedAt === null || session.targetMs === null) {
    return null;
  }
  return session.resumedAt + session.targetMs - session.accumulatedMs;
}

export function pause(session: Session, now: number): Session {
  if (session.status !== 'active') return session;
  return { ...session, accumulatedMs: elapsedMs(session, now), resumedAt: null, status: 'paused' };
}

export function resume(session: Session, now: number): Session {
  if (session.status !== 'paused') return session;
  return { ...session, resumedAt: now, status: 'active', awayFrom: null };
}

/** Stops the clock. `completed` when the countdown ran out or an open-ended session was finished. */
function stop(session: Session, at: number, status: 'completed' | 'ended'): Session {
  return {
    ...session,
    accumulatedMs: elapsedMs(session, at),
    resumedAt: null,
    status,
    endedAt: at,
    awayFrom: null,
  };
}

/** Ends by hand: an open-ended session is finished (completed); a countdown ends early. */
export function end(session: Session, now: number): Session {
  return stop(session, now, session.targetMs === null ? 'completed' : 'ended');
}

/** Quick Start "Keep focusing": the same session goes on, open-ended, counting up from its 5 minutes. */
export function continueOpenEnded(session: Session, now: number): Session {
  return { ...session, targetMs: null, resumedAt: now, status: 'active', endedAt: null };
}

/** Completes a countdown whose time ran out, at the exact moment it did (even if the tab was asleep). */
export function settle(session: Session, now: number): Session {
  const due = dueAt(session);
  return due !== null && due <= now ? stop(session, due, 'completed') : session;
}

/**
 * After AXIS comes back from being hidden since `hiddenAt`: an open-ended session that kept running
 * for longer than the threshold is flagged, so the person decides whether that time counts.
 */
export function markAway(session: Session, hiddenAt: number, now: number): Session {
  const awayLong = now - hiddenAt >= AWAY_THRESHOLD_MS;
  if (!awayLong || session.status !== 'active' || session.targetMs !== null) return session;
  return { ...session, awayFrom: session.awayFrom ?? hiddenAt };
}

/** "Remove time away": pauses the session as it was when AXIS was last seen. */
export function dropAwayTime(session: Session): Session {
  if (session.awayFrom === null) return session;
  return { ...pause(session, Math.max(session.awayFrom, session.resumedAt ?? 0)), awayFrom: null };
}

export function keepAwayTime(session: Session): Session {
  return { ...session, awayFrom: null };
}

export function isRecordable(session: Session, now: number): boolean {
  return session.kind === 'focus' && elapsedMs(session, now) >= MIN_RECORDED_MS;
}

export function parseSession(raw: unknown): Session | null {
  if (!isRecord(raw)) return null;
  const nullableNumber = (value: unknown) => value === null || isFiniteNumber(value);
  const valid =
    typeof raw['id'] === 'string' &&
    oneOf(raw['kind'], ['focus', 'break'] as const) &&
    oneOf(raw['mode'], FOCUS_MODES) &&
    typeof raw['intention'] === 'string' &&
    nullableNumber(raw['targetMs']) &&
    isFiniteNumber(raw['startedAt']) &&
    nullableNumber(raw['resumedAt']) &&
    isFiniteNumber(raw['accumulatedMs']) &&
    oneOf(raw['status'], ['active', 'paused', 'completed', 'ended'] as const) &&
    nullableNumber(raw['endedAt']) &&
    nullableNumber(raw['awayFrom'] ?? null);
  return valid ? ({ awayFrom: null, ...raw } as unknown as Session) : null;
}
