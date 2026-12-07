// Pure helpers for the daily reminder time, kept apart from expo-notifications
// so they can be unit tested.

/** Common times offered in Settings, in minutes after midnight. */
export const REMINDER_CHOICES = [5 * 60 + 30, 6 * 60, 6 * 60 + 30, 7 * 60, 8 * 60, 12 * 60, 18 * 60, 19 * 60, 20 * 60, 21 * 60];

/** 420 → "7:00 am", 1290 → "9:30 pm" (en-AU style). */
export function formatMinutes(total: number) {
  const m = ((Math.round(total) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${h24 < 12 ? 'am' : 'pm'}`;
}

/** Splits minutes after midnight into the hour and minute a daily trigger needs. */
export function toHourMinute(total: number) {
  const m = ((Math.round(total) % 1440) + 1440) % 1440;
  return { hour: Math.floor(m / 60), minute: m % 60 };
}
