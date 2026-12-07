import {
  formatChange,
  formatCount,
  formatElapsed,
  formatMoney,
  formatMoneyCompact,
  formatQuantity,
  groupBy,
  initials,
  minutesSince,
} from '@/lib/format';

describe('format helpers', () => {
  it('formats money as Australian dollars', () => {
    expect(formatMoney(18)).toBe('$18.00');
    expect(formatMoney(1234.5)).toBe('$1,234.50');
  });

  it('shortens money for chart axes', () => {
    expect(formatMoneyCompact(0)).toBe('$0');
    expect(formatMoneyCompact(820)).toBe('$820');
    expect(formatMoneyCompact(2500)).toBe('$2.5K');
    expect(formatMoneyCompact(5000)).toBe('$5K');
    expect(formatMoneyCompact(3400000)).toBe('$3.4M');
  });

  it('formats counts and signed changes', () => {
    expect(formatCount(1930)).toBe('1,930');
    expect(formatChange(0.123)).toBe('+12%');
    expect(formatChange(-0.08)).toBe('\u22128%');
    expect(formatChange(0.001)).toBe('0%');
  });

  it('trims trailing zeros from quantities', () => {
    expect(formatQuantity(12, 'kg')).toBe('12 kg');
    expect(formatQuantity(1.5, 'l')).toBe('1.5 l');
    expect(formatQuantity(0.333333, 'kg')).toBe('0.33 kg');
  });

  it('describes elapsed time', () => {
    expect(formatElapsed(0)).toBe('Just now');
    expect(formatElapsed(11)).toBe('11 min');
    expect(formatElapsed(75)).toBe('1h 15m');
  });

  it('counts whole minutes since a timestamp', () => {
    const now = Date.parse('2026-01-01T12:00:00Z');
    expect(minutesSince('2026-01-01T11:48:30Z', now)).toBe(11);
    expect(minutesSince(null, now)).toBe(0);
  });

  it('builds initials from up to two names', () => {
    expect(initials('Sam Carter')).toBe('SC');
    expect(initials('Priya')).toBe('P');
    expect(initials('Ana María de la Cruz')).toBe('AM');
  });

  it('groups while preserving first-seen order', () => {
    const groups = groupBy(['b1', 'a1', 'b2'], (s) => s[0]);
    expect(groups).toEqual([
      { title: 'b', data: ['b1', 'b2'] },
      { title: 'a', data: ['a1'] },
    ]);
  });
});
