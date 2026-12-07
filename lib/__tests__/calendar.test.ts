import { defaultEventStart, monthGrid, nextWholeHour, withDay, withTime } from '@/lib/calendarGrid';
import { buildIcs, icsFileName, icsText, icsTime } from '@/lib/ics';

describe('month grid', () => {
  it('starts weeks on Monday and pads the edges', () => {
    // December 2026 starts on a Tuesday and has 31 days.
    const weeks = monthGrid(2026, 11);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]?.getDate()).toBe(1);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    for (const w of weeks) expect(w).toHaveLength(7);
  });

  it('handles a leap February', () => {
    expect(monthGrid(2028, 1).flat().filter(Boolean)).toHaveLength(29);
  });

  it('keeps the time when changing day, and the day when changing time', () => {
    const base = new Date(2026, 11, 8, 19, 30);
    expect(withDay(base, new Date(2026, 11, 14))).toEqual(new Date(2026, 11, 14, 19, 30));
    expect(withTime(base, 10, 15)).toEqual(new Date(2026, 11, 8, 10, 15));
  });

  it('defaults to the next whole hour', () => {
    expect(nextWholeHour(new Date(2026, 11, 8, 23, 20))).toEqual(new Date(2026, 11, 9, 0, 0));
  });

  it('suggests a daytime start for new events', () => {
    expect(defaultEventStart(new Date(2026, 11, 8, 10, 15))).toEqual(new Date(2026, 11, 8, 11));
    expect(defaultEventStart(new Date(2026, 11, 8, 2, 30))).toEqual(new Date(2026, 11, 8, 18));
    expect(defaultEventStart(new Date(2026, 11, 8, 21, 5))).toEqual(new Date(2026, 11, 9, 18));
  });
});

describe('calendar files', () => {
  it('writes UTC times without punctuation', () => {
    expect(icsTime('2026-12-14T10:00:00.000Z')).toBe('20261214T100000Z');
  });

  it('escapes special characters', () => {
    expect(icsText('Hall, room 2; bring food\nThanks')).toBe('Hall\\, room 2\\; bring food\\nThanks');
  });

  it('builds a valid event, an hour long when there is no end', () => {
    const ics = buildIcs(
      { id: 'e1', title: 'Diwali dinner', startsAt: '2026-12-20T07:00:00.000Z', endsAt: null, location: 'Main hall', orgName: 'Shanti Mandir' },
      new Date('2026-12-08T00:00:00.000Z')
    );
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART:20261220T070000Z');
    expect(ics).toContain('DTEND:20261220T080000Z');
    expect(ics).toContain('LOCATION:Main hall');
    expect(ics).toContain('DESCRIPTION:From Shanti Mandir');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds long lines', () => {
    const ics = buildIcs({ id: 'e2', title: 'x'.repeat(200), startsAt: '2026-12-20T07:00:00.000Z', endsAt: null });
    for (const line of ics.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75);
  });

  it('makes tidy file names', () => {
    expect(icsFileName('Sunday diwan & langar!')).toBe('sunday-diwan-langar.ics');
    expect(icsFileName('ਸੁਖਮਨੀ')).toBe('event.ics');
  });
});
