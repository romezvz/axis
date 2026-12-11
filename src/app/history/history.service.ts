import { Injectable, computed } from '@angular/core';
import { startOfDay } from '../core/format';
import { isFiniteNumber, isRecord, oneOf, storedSignal } from '../core/storage';
import { FOCUS_MODES, FocusMode } from '../focus/session';

/** A finished focus session. `focusedMs` is effective focus time: pauses are not included. */
export interface HistoryEntry {
  readonly id: string;
  readonly mode: FocusMode;
  readonly intention: string;
  readonly focusedMs: number;
  readonly startedAt: number;
  readonly endedAt: number;
}

export interface FocusTotals {
  readonly focusedMs: number;
  readonly sessions: number;
}

/** Focus history, newest first. Entries are keyed by session id, so recording twice never duplicates. */
@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly store = storedSignal<readonly HistoryEntry[]>('history', () => [], parseHistory);

  readonly entries = this.store.value;

  /** Adds the entry or replaces the one with the same id (Quick Start kept going, another tab). */
  record(entry: HistoryEntry): void {
    this.store.update((entries) =>
      [entry, ...entries.filter((existing) => existing.id !== entry.id)].sort(
        (a, b) => b.startedAt - a.startedAt,
      ),
    );
  }

  remove(id: string): void {
    this.store.update((entries) => entries.filter((entry) => entry.id !== id));
  }

  reset(): void {
    this.store.reset();
  }

  /** Totals for sessions started from `from` (inclusive) to `to` (exclusive). */
  totals(from: number, to = Infinity): FocusTotals {
    return totalsOf(this.entries().filter((e) => e.startedAt >= from && e.startedAt < to));
  }

  readonly today = computed(() => this.totals(startOfDay(Date.now())));
}

export function totalsOf(entries: readonly HistoryEntry[]): FocusTotals {
  return {
    focusedMs: entries.reduce((sum, entry) => sum + entry.focusedMs, 0),
    sessions: entries.length,
  };
}

function parseHistory(raw: unknown): readonly HistoryEntry[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (entry): entry is HistoryEntry =>
      isRecord(entry) &&
      typeof entry['id'] === 'string' &&
      oneOf(entry['mode'], FOCUS_MODES) &&
      typeof entry['intention'] === 'string' &&
      isFiniteNumber(entry['focusedMs']) &&
      isFiniteNumber(entry['startedAt']) &&
      isFiniteNumber(entry['endedAt']),
  );
}
