import { dayNumber, findVerse, verseForDate, VERSES } from '@/lib/readings';

describe('daily verse', () => {
  it('stays the same all day', () => {
    expect(verseForDate(new Date(2026, 11, 8, 0, 5))).toBe(verseForDate(new Date(2026, 11, 8, 23, 55)));
  });

  it('moves on one verse each day and wraps around', () => {
    const today = new Date(2026, 11, 8);
    const i = VERSES.indexOf(verseForDate(today));
    const tomorrow = new Date(2026, 11, 9);
    expect(VERSES.indexOf(verseForDate(tomorrow))).toBe((i + 1) % VERSES.length);
    const later = new Date(2026, 11, 8 + VERSES.length);
    expect(verseForDate(later)).toBe(verseForDate(today));
  });

  it('counts days across month and year ends', () => {
    expect(dayNumber(new Date(2027, 0, 1)) - dayNumber(new Date(2026, 11, 31))).toBe(1);
  });

  it('finds a verse by reference', () => {
    expect(findVerse('2.47')?.chapter).toBe(2);
    expect(findVerse('99.1')).toBeUndefined();
    expect(findVerse(null)).toBeUndefined();
  });

  it('every verse has a well-formed reference matching its chapter', () => {
    for (const v of VERSES) {
      expect(v.ref).toMatch(/^\d+\.\d+$/);
      expect(Number(v.ref.split('.')[0])).toBe(v.chapter);
    }
  });
});
