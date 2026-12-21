import { TestBed } from '@angular/core/testing';
import { NotificationService } from '../core/notification.service';
import { PreferencesService } from '../core/preferences.service';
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
    vi.useFakeTimers({
      toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    });
    vi.setSystemTime(new Date(2026, 11, 11, 9, 0));
    localStorage.clear();
    reload();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('moves a retired duration (60, 90) to 25 without touching a running session', () => {
    focus.setMode('timer');
    focus.start();
    TestBed.tick();
    TestBed.inject(PreferencesService).set('defaultMinutes', 45);
    TestBed.tick();
    for (const key of Object.keys(localStorage)) {
      const old = localStorage
        .getItem(key)!
        .replace(/"(minutes|defaultMinutes)":\d+/g, '"$1":90')
        .replace(/"targetMs":\d+/, `"targetMs":${90 * MIN}`);
      localStorage.setItem(key, old);
    }
    expect(JSON.stringify(localStorage)).toContain('90');
    reload();
    expect(TestBed.inject(PreferencesService).value().defaultMinutes).toBe(25);
    expect(focus.minutes()).toBe(25);
    expect(focus.session()?.targetMs).toBe(90 * MIN);
  });

  it('flags a live completion for the popup, but not one found after a reload', () => {
    focus.setMode('timer');
    focus.setMinutes(15);
    focus.start();
    TestBed.tick();
    const id = focus.session()?.id;
    vi.advanceTimersByTime(15 * MIN + 100);
    expect(focus.finished()).toBe(id);

    focus.done();
    focus.start();
    vi.setSystemTime(Date.now() + 60 * MIN);
    reload();
    expect(focus.session()?.status).toBe('completed');
    expect(focus.finished()).toBeNull();
  });

  describe('end-of-session notification', () => {
    const runTimer = () => {
      focus.setMode('timer');
      focus.setMinutes(15);
      focus.setIntention('Write the spec');
      focus.start();
      TestBed.tick();
      vi.advanceTimersByTime(15 * MIN + 100);
    };

    it('notifies when enabled and AXIS is in the background', () => {
      const show = vi.spyOn(TestBed.inject(NotificationService), 'show').mockResolvedValue();
      TestBed.inject(PreferencesService).set('notifications', true);
      vi.spyOn(document, 'hasFocus').mockReturnValue(false);
      runTimer();
      expect(show).toHaveBeenCalledOnce();
      expect(show).toHaveBeenCalledWith('Session complete.', 'Write the spec');
    });

    it('stays quiet when disabled or when AXIS is in front', () => {
      const show = vi.spyOn(TestBed.inject(NotificationService), 'show').mockResolvedValue();
      vi.spyOn(document, 'hasFocus').mockReturnValue(false);
      runTimer();
      expect(show).not.toHaveBeenCalled();

      focus.done();
      TestBed.inject(PreferencesService).set('notifications', true);
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      runTimer();
      expect(show).not.toHaveBeenCalled();
    });
  });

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
