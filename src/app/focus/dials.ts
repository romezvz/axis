import type { Dictionary } from '../core/i18n';
import type { DialOption } from './dial-row';
import {
  BREAK_MINUTES,
  BreakMinutes,
  FocusMode,
  QUICK_START_MINUTES,
  Session,
  TIMER_MINUTES,
  TimerMinutes,
} from './session';

const TIMER_LOOKS = { 15: 'ticks', 25: 'line', 45: 'arc' } as const;
const BREAK_LOOKS = { 5: 'blocks', 10: 'ticks', 15: 'line' } as const;

/** How long to focus, in one row: Quick Start, the timers and Flow, which has no end. */
export function focusDials(modes: Dictionary['modes']): readonly DialOption[] {
  return [
    {
      key: 'quick',
      minutes: QUICK_START_MINUTES,
      look: 'blocks',
      label: `${modes.quick}, ${QUICK_START_MINUTES} min`,
    },
    ...TIMER_MINUTES.map((minutes) => ({
      key: `${minutes}`,
      minutes,
      look: TIMER_LOOKS[minutes],
      label: `${minutes} min`,
    })),
    { key: 'flow', minutes: 0, look: 'dots', label: modes.flow },
  ];
}

export function breakDials(): readonly DialOption[] {
  return BREAK_MINUTES.map((minutes) => ({
    key: `break-${minutes}`,
    minutes,
    look: BREAK_LOOKS[minutes],
    label: `${minutes} min`,
  }));
}

/** The dial a session runs on. Quick Start kept going has no end either, so it runs on Flow's. */
export function dialKey(session: Session): string {
  if (session.targetMs === null) return 'flow';
  const minutes = Math.round(session.targetMs / 60_000);
  if (session.kind === 'break') return `break-${minutes}`;
  return session.mode === 'quick' ? 'quick' : `${minutes}`;
}

export function focusChoice(key: string): { mode: FocusMode; minutes?: TimerMinutes } {
  if (key === 'quick' || key === 'flow') return { mode: key };
  return { mode: 'timer', minutes: TIMER_MINUTES.find((minutes) => `${minutes}` === key) };
}

export function breakMinutesOf(key: string): BreakMinutes | undefined {
  return BREAK_MINUTES.find((minutes) => `break-${minutes}` === key);
}
