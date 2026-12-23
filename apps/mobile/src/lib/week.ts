/** Dates as the server gives them, "2026-12-24", read as calendar days whatever the phone's timezone. */
const parse = (date: string) => new Date(`${date}T12:00:00Z`);

export function addDays(date: string, days: number): string {
  const next = parse(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** The 7 days a Weekly Plan from `first` covers. */
export const weekFrom = (first: string) =>
  Array.from({ length: 7 }, (_, day) => addDays(first, day));

/** "Thu", or "Thursday" */
export const weekday = (date: string, length: 'short' | 'long' = 'short') =>
  parse(date).toLocaleDateString(undefined, { weekday: length, timeZone: 'UTC' });

/** "Thursday 24 December" */
export const longDate = (date: string) =>
  parse(date).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
