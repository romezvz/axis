import { Injectable } from '@angular/core';
import {
  BREAK_MINUTES,
  BreakMinutes,
  FOCUS_MODES,
  FocusMode,
  TIMER_MINUTES,
  TimerMinutes,
} from '../focus/session';
import { isRecord, oneOf, storedSignal } from './storage';

export interface Preferences {
  readonly defaultMode: FocusMode;
  readonly defaultMinutes: TimerMinutes;
  readonly defaultBreakMinutes: BreakMinutes;
  readonly completionSound: boolean;
  /** System notification when a session or break ends; needs the browser permission. */
  readonly notifications: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  defaultMode: 'timer',
  defaultMinutes: 25,
  defaultBreakMinutes: 5,
  completionSound: true,
  notifications: false,
};

/** Focus preferences from Settings, saved on every change. */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly store = storedSignal<Preferences>(
    'preferences',
    () => DEFAULT_PREFERENCES,
    parsePreferences,
  );

  readonly value = this.store.value;

  set<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
    this.store.update((preferences) => ({ ...preferences, [key]: value }));
  }

  reset(): void {
    this.store.reset();
  }
}

function parsePreferences(raw: unknown): Preferences | null {
  if (!isRecord(raw)) return null;
  return {
    defaultMode: oneOf(raw['defaultMode'], FOCUS_MODES)
      ? raw['defaultMode']
      : DEFAULT_PREFERENCES.defaultMode,
    defaultMinutes: oneOf(raw['defaultMinutes'], TIMER_MINUTES)
      ? raw['defaultMinutes']
      : DEFAULT_PREFERENCES.defaultMinutes,
    defaultBreakMinutes: oneOf(raw['defaultBreakMinutes'], BREAK_MINUTES)
      ? raw['defaultBreakMinutes']
      : DEFAULT_PREFERENCES.defaultBreakMinutes,
    completionSound:
      typeof raw['completionSound'] === 'boolean'
        ? raw['completionSound']
        : DEFAULT_PREFERENCES.completionSound,
    notifications:
      typeof raw['notifications'] === 'boolean'
        ? raw['notifications']
        : DEFAULT_PREFERENCES.notifications,
  };
}
