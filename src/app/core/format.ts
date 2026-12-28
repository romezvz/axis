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

/** Focused time summary: `0 min`, `45 s`, `25 min`, `1 h 40 min`, `2 h`. Rounded down. */
export function formatDuration(ms: number): string {
  // Short sessions show seconds, so a 40-second session does not read as "0 min".
  if (ms >= 1000 && ms < MINUTE) return `${Math.floor(ms / 1000)} s`;
  const minutes = Math.floor(Math.max(0, ms) / MINUTE);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${pad(rest)} min`;
}

export const minutesToMs = (minutes: number) => minutes * MINUTE;

function pad(value: number): string {
  return value.toString().padStart(2, '0');
}
