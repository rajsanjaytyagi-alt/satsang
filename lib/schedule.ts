// Quick choices for when a scheduled notice goes out: a day in the next week
// and one of a few common times. Simple to tap, and needs no native date
// picker. (A full date and time picker arrives with event creation.)

export type DayOption = { key: string; offset: number; date: Date };

/** Today and the next six days, at midnight local time. */
export function dayOptions(now = new Date()): DayOption[] {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    return { key: `d${offset}`, offset, date };
  });
}

/** Hours (24h) offered for a scheduled notice. */
export const SEND_HOURS = [7, 9, 12, 17, 19] as const;

export function atHour(day: Date, hour: number) {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
}

/** A scheduled time must be at least a couple of minutes away. */
export function isTooSoon(when: Date, now = new Date()) {
  return when.getTime() < now.getTime() + 2 * 60000;
}

/** The first offered time today that's still ahead, else 7 am tomorrow. */
export function defaultSendTime(now = new Date()): { dayOffset: number; hour: number } {
  const today = dayOptions(now)[0].date;
  const hour = SEND_HOURS.find((h) => !isTooSoon(atHour(today, h), now));
  return hour === undefined ? { dayOffset: 1, hour: SEND_HOURS[0] } : { dayOffset: 0, hour };
}
