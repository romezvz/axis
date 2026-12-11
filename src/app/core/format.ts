const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** Timer readout: `25:00`, `05:00`, `1:02:03`. Rounds up so a countdown shows 00:00 only at the end. */
export function formatClock(ms: number, roundUp = false): string {
  const total = Math.max(0, roundUp ? Math.ceil(ms / SECOND) : Math.floor(ms / SECOND));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mmss = `${pad(minutes)}:${pad(seconds)}`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}

/** Focused time summary: `0m`, `45s`, `25m`, `1h 40m`, `2h`. Rounded down. */
export function formatDuration(ms: number): string {
  // Short sessions show seconds, so a 40-second session does not read as "0m".
  if (ms >= 1000 && ms < MINUTE) return `${Math.floor(ms / 1000)}s`;
  const minutes = Math.floor(Math.max(0, ms) / MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest}m`;
  return rest === 0 ? `${hours}h` : `${hours}h ${pad(rest)}m`;
}

export const minutesToMs = (minutes: number) => minutes * MINUTE;

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}

/** Local midnight of the day containing `time`. */
export function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Local midnight of the Monday of the week containing `time` (weeks run Monday to Sunday). */
export function startOfWeek(time: number): number {
  const date = new Date(startOfDay(time));
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date.getTime();
}

/** Midnight `days` days after `dayStart`, safe across daylight-saving changes. */
export function addDays(dayStart: number, days: number): number {
  const date = new Date(dayStart);
  date.setDate(date.getDate() + days);
  return date.getTime();
}
