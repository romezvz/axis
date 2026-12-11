import {
  AWAY_THRESHOLD_MS,
  continueOpenEnded,
  createSession,
  dropAwayTime,
  elapsedMs,
  end,
  markAway,
  parseSession,
  pause,
  remainingMs,
  resume,
  settle,
} from './session';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 11, 9, 0);

describe('session time', () => {
  it('excludes pauses from the elapsed time', () => {
    let session = createSession('focus', 'timer', 'Spec', 25 * MIN, T0);
    session = pause(session, T0 + 5 * MIN);
    session = resume(session, T0 + 15 * MIN);

    expect(elapsedMs(session, T0 + 20 * MIN)).toBe(10 * MIN);
    expect(remainingMs(session, T0 + 20 * MIN)).toBe(15 * MIN);
  });

  it('keeps a paused session frozen however long it waits', () => {
    const paused = pause(createSession('focus', 'timer', '', 25 * MIN, T0), T0 + MIN);

    expect(settle(paused, T0 + 10 * 60 * MIN)).toBe(paused);
    expect(elapsedMs(paused, T0 + 10 * 60 * MIN)).toBe(MIN);
  });

  it('completes a countdown at its exact end, even when checked hours later', () => {
    const session = createSession('focus', 'quick', '', 5 * MIN, T0);
    const settled = settle(session, T0 + 120 * MIN);

    expect(settled.status).toBe('completed');
    expect(settled.endedAt).toBe(T0 + 5 * MIN);
    expect(elapsedMs(settled, T0 + 120 * MIN)).toBe(5 * MIN);
  });

  it('leaves a countdown running before its end', () => {
    const session = createSession('focus', 'timer', '', 25 * MIN, T0);

    expect(settle(session, T0 + 24 * MIN)).toBe(session);
  });

  it('ends a countdown early but completes an open-ended session', () => {
    expect(end(createSession('focus', 'timer', '', 25 * MIN, T0), T0 + MIN).status).toBe('ended');
    expect(end(createSession('focus', 'flow', '', null, T0), T0 + MIN).status).toBe('completed');
  });

  it('keeps a completed Quick Start going as the same, open-ended session', () => {
    const started = settle(createSession('focus', 'quick', '', 5 * MIN, T0), T0 + 5 * MIN);
    const going = continueOpenEnded(started, T0 + 6 * MIN);

    expect(going.id).toBe(started.id);
    expect(going.targetMs).toBeNull();
    expect(elapsedMs(going, T0 + 16 * MIN)).toBe(15 * MIN);
  });
});

describe('time away', () => {
  it('flags an open-ended session that ran while AXIS was hidden for long', () => {
    const flow = createSession('focus', 'flow', '', null, T0);
    const back = markAway(flow, T0 + 10 * MIN, T0 + 10 * MIN + AWAY_THRESHOLD_MS);

    expect(back.awayFrom).toBe(T0 + 10 * MIN);
  });

  it('drops the time away by pausing at the moment AXIS was last seen', () => {
    const flow = createSession('focus', 'flow', '', null, T0);
    const back = markAway(flow, T0 + 10 * MIN, T0 + 90 * MIN);
    const dropped = dropAwayTime(back);

    expect(dropped.status).toBe('paused');
    expect(dropped.awayFrom).toBeNull();
    expect(elapsedMs(dropped, T0 + 90 * MIN)).toBe(10 * MIN);
  });

  it('ignores short absences and countdowns', () => {
    const flow = createSession('focus', 'flow', '', null, T0);
    const timer = createSession('focus', 'timer', '', 90 * MIN, T0);

    expect(markAway(flow, T0, T0 + 5 * MIN)).toBe(flow);
    expect(markAway(timer, T0, T0 + 60 * MIN)).toBe(timer);
  });
});

describe('parseSession', () => {
  it('accepts a saved session and rejects anything else', () => {
    const session = createSession('focus', 'timer', 'Spec', 25 * MIN, T0);

    expect(parseSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
    expect(parseSession({ ...session, status: 'running' })).toBeNull();
    expect(parseSession('session')).toBeNull();
  });
});
