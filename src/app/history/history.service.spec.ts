import { TestBed } from '@angular/core/testing';
import { HistoryEntry, HistoryService } from './history.service';

const entry = (id: string, startedAt: number, focusedMs = 60_000): HistoryEntry => ({
  id,
  mode: 'timer',
  intention: id,
  focusedMs,
  startedAt,
  endedAt: startedAt + focusedMs,
});

describe('HistoryService', () => {
  beforeEach(() => localStorage.clear());

  it('never duplicates a session recorded twice and keeps newest first', () => {
    const history = TestBed.inject(HistoryService);
    history.record(entry('a', 1000));
    history.record(entry('b', 5000));
    history.record(entry('a', 1000, 120_000));

    expect(history.entries().map((e) => e.id)).toEqual(['b', 'a']);
    expect(history.entries()[1].focusedMs).toBe(120_000);
  });

  it('totals a period and removes single sessions', () => {
    const history = TestBed.inject(HistoryService);
    history.record(entry('a', 1000));
    history.record(entry('b', 5000));
    history.remove('a');

    expect(history.totals(0)).toEqual({ focusedMs: 60_000, sessions: 1 });
    expect(history.totals(6000)).toEqual({ focusedMs: 0, sessions: 0 });
  });

  it('ignores corrupt storage', () => {
    localStorage.setItem('axis-history', '{not json');
    expect(TestBed.inject(HistoryService).entries()).toEqual([]);
  });
});
