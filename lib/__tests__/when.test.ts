import { formatDay, greeting, groupByDay, timeAgo } from '@/lib/when';
import { formatMinutes, toHourMinute } from '@/lib/reminderTime';

describe('timeAgo', () => {
  const now = new Date(2026, 11, 8, 12, 0).getTime();
  const ago = (min: number) => new Date(now - min * 60000).toISOString();
  it('reads naturally', () => {
    expect(timeAgo(ago(0), now)).toBe('Just now');
    expect(timeAgo(ago(5), now)).toBe('5 min ago');
    expect(timeAgo(ago(60), now)).toBe('1 hour ago');
    expect(timeAgo(ago(180), now)).toBe('3 hours ago');
    expect(timeAgo(ago(60 * 24), now)).toBe('Yesterday');
    expect(timeAgo(ago(60 * 24 * 3), now)).toBe('3 days ago');
  });
  it('never says a future time is in the past', () => {
    expect(timeAgo(new Date(now + 60000).toISOString(), now)).toBe('Just now');
  });
});

describe('formatDay', () => {
  const now = new Date(2026, 11, 8, 9, 0);
  it('names today, tomorrow and yesterday', () => {
    expect(formatDay(new Date(2026, 11, 8, 19).toISOString(), now)).toBe('Today');
    expect(formatDay(new Date(2026, 11, 9, 7).toISOString(), now)).toBe('Tomorrow');
    expect(formatDay(new Date(2026, 11, 7, 21).toISOString(), now)).toBe('Yesterday');
  });
});

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(new Date(2026, 0, 1, 6))).toBe('Good morning');
    expect(greeting(new Date(2026, 0, 1, 13))).toBe('Good afternoon');
    expect(greeting(new Date(2026, 0, 1, 20))).toBe('Good evening');
  });
});

describe('groupByDay', () => {
  it('groups consecutive items on the same local day', () => {
    const items = [new Date(2026, 11, 8, 9), new Date(2026, 11, 8, 18), new Date(2026, 11, 9, 9)].map((d) => d.toISOString());
    const groups = groupByDay(items, (x) => x);
    expect(groups.map((g) => g.items.length)).toEqual([2, 1]);
  });
});

describe('reminder time', () => {
  it('formats minutes after midnight', () => {
    expect(formatMinutes(0)).toBe('12:00 am');
    expect(formatMinutes(7 * 60)).toBe('7:00 am');
    expect(formatMinutes(12 * 60)).toBe('12:00 pm');
    expect(formatMinutes(21 * 60 + 30)).toBe('9:30 pm');
  });
  it('splits into hour and minute, wrapping past midnight', () => {
    expect(toHourMinute(390)).toEqual({ hour: 6, minute: 30 });
    expect(toHourMinute(1440 + 60)).toEqual({ hour: 1, minute: 0 });
  });
});
