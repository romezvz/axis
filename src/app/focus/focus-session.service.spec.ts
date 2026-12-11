import { TestBed } from '@angular/core/testing';
import { HistoryService } from '../history/history.service';
import { FocusSessionService } from './focus-session.service';

const MIN = 60_000;

describe('FocusSessionService', () => {
  let focus: FocusSessionService;

  /** A fresh app instance reading the same localStorage, as after a reload. */
  function reload(): void {
    TestBed.resetTestingModule();
    focus = TestBed.inject(FocusSessionService);
    TestBed.tick();
  }

  const history = () => TestBed.inject(HistoryService).entries();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout'] });
    vi.setSystemTime(new Date(2026, 11, 11, 9, 0));
    localStorage.clear();
    reload();
  });

  afterEach(() => vi.useRealTimers());

  it('records a completed timer once, with its full length', () => {
    focus.setMode('timer');
    focus.setMinutes(25);
    focus.setIntention('Write the spec');
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(25 * MIN + 1000);

    expect(focus.session()?.status).toBe('completed');
    expect(history()).toHaveLength(1);
    expect(history()[0]).toMatchObject({
      mode: 'timer',
      intention: 'Write the spec',
      focusedMs: 25 * MIN,
    });
  });

  it('restores a running session after a reload and completes it at the right time', () => {
    focus.setMode('timer');
    focus.setMinutes(15);
    focus.start();
    vi.advanceTimersByTime(5 * MIN);

    reload();
    expect(focus.session()?.status).toBe('active');
    expect(focus.remainingMs()).toBe(10 * MIN);

    vi.setSystemTime(Date.now() + 60 * MIN);
    reload();
    expect(focus.session()?.status).toBe('completed');
    expect(history()).toHaveLength(1);
    expect(history()[0].focusedMs).toBe(15 * MIN);

    reload();
    expect(history()).toHaveLength(1);
  });

  it('keeps a paused session paused across reloads, excluding the pause', () => {
    focus.setMode('timer');
    focus.setMinutes(25);
    focus.start();
    vi.advanceTimersByTime(10 * MIN);
    focus.pause();
    vi.setSystemTime(Date.now() + 120 * MIN);

    reload();
    expect(focus.session()?.status).toBe('paused');
    expect(focus.elapsedMs()).toBe(10 * MIN);

    focus.resume();
    TestBed.tick();
    vi.advanceTimersByTime(15 * MIN + 1000);
    expect(history()[0].focusedMs).toBe(25 * MIN);
  });

  it('saves an early end only when asked to, and never under 10 seconds', () => {
    focus.setMode('timer');
    focus.start();
    vi.advanceTimersByTime(9_000);
    focus.end(true);
    expect(history()).toHaveLength(0);

    focus.start();
    vi.advanceTimersByTime(6 * MIN);
    focus.discard();
    expect(history()).toHaveLength(0);

    focus.start();
    vi.advanceTimersByTime(6 * MIN);
    focus.end(true);
    expect(focus.session()?.status).toBe('ended');
    expect(history()).toHaveLength(1);
    expect(history()[0].focusedMs).toBe(6 * MIN);
  });

  it('records a short session from 10 seconds on', () => {
    focus.setMode('flow');
    focus.start();
    vi.advanceTimersByTime(15_000);
    focus.end(true);
    expect(history()).toHaveLength(1);
    expect(history()[0].focusedMs).toBe(15_000);
  });

  it('updates the same history entry when a Quick Start keeps going', () => {
    focus.setMode('quick');
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(5 * MIN + 1000);
    expect(history()[0].focusedMs).toBe(5 * MIN);

    focus.keepGoing();
    TestBed.tick();
    vi.advanceTimersByTime(20 * MIN);
    focus.end(true);

    expect(history()).toHaveLength(1);
    expect(history()[0].mode).toBe('quick');
    expect(history()[0].focusedMs).toBe(25 * MIN);
  });

  it('runs breaks without recording them', () => {
    focus.setMode('timer');
    focus.setMinutes(15);
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(15 * MIN + 1000);
    focus.startBreak(5);
    TestBed.tick();
    vi.advanceTimersByTime(5 * MIN + 1000);

    expect(focus.session()).toMatchObject({ kind: 'break', status: 'completed' });
    expect(history()).toHaveLength(1);
  });
});
