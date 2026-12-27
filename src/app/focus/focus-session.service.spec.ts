import { TestBed } from '@angular/core/testing';
import { NotificationService } from '../core/notification.service';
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
    for (const key of Object.keys(localStorage)) {
      const old = localStorage
        .getItem(key)!
        .replace(/"minutes":\d+/, '"minutes":90')
        .replace(/"targetMs":\d+/, `"targetMs":${90 * MIN}`);
      localStorage.setItem(key, old);
    }
    expect(JSON.stringify(localStorage)).toContain('90');
    reload();
    expect(focus.minutes()).toBe(25);
    expect(focus.session()?.targetMs).toBe(90 * MIN);
  });

  it('opens with the mode, duration and break last used', () => {
    expect([focus.mode(), focus.minutes(), focus.breakMinutes()]).toEqual(['timer', 25, 5]);
    focus.setMode('flow');
    focus.setMinutes(45);
    focus.setBreakMinutes(10);
    TestBed.tick();
    reload();
    expect([focus.mode(), focus.minutes(), focus.breakMinutes()]).toEqual(['flow', 45, 10]);
  });

  it('asks about notifications when a session starts', () => {
    const request = vi
      .spyOn(TestBed.inject(NotificationService), 'request')
      .mockResolvedValue(true);
    focus.start();
    expect(request).toHaveBeenCalledOnce();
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

    it('notifies when AXIS is in the background', () => {
      const show = vi.spyOn(TestBed.inject(NotificationService), 'show').mockResolvedValue();
      vi.spyOn(document, 'hasFocus').mockReturnValue(false);
      runTimer();
      expect(show).toHaveBeenCalledOnce();
      expect(show).toHaveBeenCalledWith('Sesión completada.', 'Write the spec');
    });

    it('stays quiet when AXIS is in front', () => {
      const show = vi.spyOn(TestBed.inject(NotificationService), 'show').mockResolvedValue();
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      runTimer();
      expect(show).not.toHaveBeenCalled();
    });
  });

  it('completes a timer at its full length, and stores no log of it', () => {
    focus.setMode('timer');
    focus.setMinutes(25);
    focus.setIntention('Write the spec');
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(25 * MIN + 1000);

    expect(focus.session()?.status).toBe('completed');
    expect(focus.elapsedMs()).toBe(25 * MIN);
    focus.done();
    TestBed.tick();
    expect(Object.keys(localStorage)).toEqual(['axis-focus']);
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
    expect(focus.elapsedMs()).toBe(15 * MIN);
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
    expect(focus.session()?.status).toBe('completed');
    expect(focus.elapsedMs()).toBe(25 * MIN);
  });

  it('ends early with the time run so far', () => {
    focus.setMode('timer');
    focus.start();
    vi.advanceTimersByTime(6 * MIN);
    focus.end();
    expect(focus.session()?.status).toBe('ended');
    expect(focus.elapsedMs()).toBe(6 * MIN);
  });

  it('keeps the same session when a Quick Start keeps going', () => {
    focus.setMode('quick');
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(5 * MIN + 1000);
    const id = focus.session()?.id;

    focus.keepGoing();
    TestBed.tick();
    vi.advanceTimersByTime(20 * MIN);
    focus.end();

    expect(focus.session()?.id).toBe(id);
    expect(focus.elapsedMs()).toBe(25 * MIN);
  });

  it('runs a break of the chosen length', () => {
    focus.setMode('timer');
    focus.setMinutes(15);
    focus.start();
    TestBed.tick();
    vi.advanceTimersByTime(15 * MIN + 1000);
    focus.startBreak();
    TestBed.tick();
    vi.advanceTimersByTime(5 * MIN + 1000);

    expect(focus.session()).toMatchObject({ kind: 'break', status: 'completed' });
    expect(focus.elapsedMs()).toBe(5 * MIN);
  });
});
