import { formatClock, formatDuration } from './format';

describe('format', () => {
  it('formats the timer readout', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(5 * 60_000 - 1)).toBe('04:59');
    expect(formatClock(5 * 60_000 - 1, true)).toBe('05:00');
    expect(formatClock(3_723_000)).toBe('1:02:03');
    expect(formatClock(-5)).toBe('00:00');
  });

  it('formats focused time in whole minutes', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(59_000)).toBe('59 s');
    expect(formatDuration(25 * 60_000)).toBe('25 min');
    expect(formatDuration(100 * 60_000)).toBe('1 h 40 min');
    expect(formatDuration(125 * 60_000)).toBe('2 h 05 min');
    expect(formatDuration(120 * 60_000)).toBe('2 h');
  });
});
