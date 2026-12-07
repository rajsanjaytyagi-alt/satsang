import { atHour, dayOptions, defaultSendTime, isTooSoon } from '@/lib/schedule';

describe('scheduling choices', () => {
  const tuesdayMorning = new Date(2026, 11, 8, 8, 30);

  it('offers today and the next six days', () => {
    const days = dayOptions(tuesdayMorning);
    expect(days).toHaveLength(7);
    expect(days[0].date.getDate()).toBe(8);
    expect(days[6].date.getDate()).toBe(14);
    expect(days[0].date.getHours()).toBe(0);
  });

  it('crosses month ends', () => {
    const days = dayOptions(new Date(2026, 11, 29, 10));
    expect(days[3].date.getMonth()).toBe(0);
    expect(days[3].date.getFullYear()).toBe(2027);
  });

  it('refuses times that have passed or are moments away', () => {
    expect(isTooSoon(atHour(tuesdayMorning, 7), tuesdayMorning)).toBe(true);
    expect(isTooSoon(new Date(tuesdayMorning.getTime() + 60000), tuesdayMorning)).toBe(true);
    expect(isTooSoon(atHour(tuesdayMorning, 9), tuesdayMorning)).toBe(false);
  });

  it('defaults to the next offered time today, or tomorrow morning', () => {
    expect(defaultSendTime(tuesdayMorning)).toEqual({ dayOffset: 0, hour: 9 });
    expect(defaultSendTime(new Date(2026, 11, 8, 21))).toEqual({ dayOffset: 1, hour: 7 });
  });
});
