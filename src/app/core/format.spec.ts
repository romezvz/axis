import { addDays, formatClock, formatDuration, startOfWeek } from './format';

describe('format', () => {
  it('formats the timer readout', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(5 * 60_000 - 1)).toBe('04:59');
    expect(formatClock(5 * 60_000 - 1, true)).toBe('05:00');
    expect(formatClock(3_723_000)).toBe('1:02:03');
    expect(formatClock(-5)).toBe('00:00');
  });

  it('formats focused time in whole minutes', () => {
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(59_000)).toBe('59s');
    expect(formatDuration(25 * 60_000)).toBe('25m');
    expect(formatDuration(100 * 60_000)).toBe('1h 40m');
    expect(formatDuration(125 * 60_000)).toBe('2h 05m');
    expect(formatDuration(120 * 60_000)).toBe('2h');
  });

  it('starts weeks on Monday', () => {
    const sunday = new Date(2026, 11, 13, 22, 0).getTime();
    const monday = startOfWeek(sunday);

    expect(new Date(monday).getDay()).toBe(1);
    expect(new Date(monday).getDate()).toBe(7);
    expect(new Date(addDays(monday, 6)).getDate()).toBe(13);
  });
});
