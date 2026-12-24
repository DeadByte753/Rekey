// A "week" is identified by the date of its Monday, in UTC: "2026-12-21".
// Nothing is ever deleted at reset. Queries only look at the current week,
// so the reset happens by itself at Monday 00:00 UTC.
const DAY = 86_400_000;

export function currentWeek(now: Date = new Date()): string {
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  return new Date(midnight - daysSinceMonday * DAY).toISOString().slice(0, 10);
}

export function shiftWeek(week: string, weeks: number): string {
  return new Date(Date.parse(week) + weeks * 7 * DAY).toISOString().slice(0, 10);
}

export function nextReset(now: Date = new Date()): Date {
  return new Date(shiftWeek(currentWeek(now), 1));
}
