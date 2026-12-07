// Pure date helpers for the in-app date picker (no native module, so it
// works the same on iOS, Android and web).

/** Weeks of a month, Monday first. Days outside the month are null. */
export function monthGrid(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday = 0
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

export const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** `base` with its date replaced by `day`'s, keeping the time. */
export function withDay(base: Date, day: Date) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), base.getHours(), base.getMinutes());
}

/** `base` with the time set (24h hour, minute). */
export function withTime(base: Date, hour: number, minute: number) {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), hour, minute);
}

/** The next whole hour from now, for a sensible default start time. */
export function nextWholeHour(now = new Date()) {
  const d = new Date(now);
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return d;
}

/** A sensible start for a new event: the next whole hour in the daytime,
 * otherwise 6 pm (today if it's early morning, tomorrow if it's late). */
export function defaultEventStart(now = new Date()) {
  const d = nextWholeHour(now);
  if (d.getHours() >= 8 && d.getHours() <= 20) return d;
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18);
  if (now.getHours() >= 18) evening.setDate(evening.getDate() + 1);
  return evening;
}

/** Mon–Sun short labels in the given locale, Monday first. */
export function weekdayLabels(locale: string) {
  // 1 Jan 2024 was a Monday.
  return Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: 'narrow' }));
}
