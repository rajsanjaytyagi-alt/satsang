import { CURRENCY, LOCALE } from '@/constants/app';

const currency = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });

export function formatMoney(amount: number) {
  return currency.format(Number(amount) || 0);
}

const count = new Intl.NumberFormat(LOCALE);

/** Whole-number counts with thousands separators: 1,930. */
export function formatCount(n: number) {
  return count.format(Math.round(Number(n) || 0));
}

/** The currency's symbol, e.g. "$" for AUD in en-AU. */
const symbol = currency.format(0).replace(/[\d.,\s\u00a0]/g, '') || '$';

/** Short money for axes and tight spaces: $820, $1.2K, $3.4M. */
export function formatMoneyCompact(amount: number) {
  const n = Number(amount) || 0;
  if (Math.abs(n) >= 1e6) return `${symbol}${parseFloat((n / 1e6).toFixed(1))}M`;
  if (Math.abs(n) >= 1e3) return `${symbol}${parseFloat((n / 1e3).toFixed(1))}K`;
  return `${symbol}${Math.round(n)}`;
}

/** Signed percentage change: "+12%", "−8%" (true minus sign), "0%". */
export function formatChange(ratio: number) {
  const pct = Math.round(ratio * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : '\u2212'}${Math.abs(pct)}%`;
}

/** Trims trailing zeros so stock reads "12 kg" / "1.5 l", not "12.00 kg". */
export function formatQuantity(quantity: number, unit: string) {
  const n = Number(quantity) || 0;
  return `${Number.isInteger(n) ? n : parseFloat(n.toFixed(2))} ${unit}`;
}

export function minutesSince(iso: string | null, now = Date.now()) {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

export function formatElapsed(minutes: number) {
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `${h}h ${minutes % 60}m`;
}

/** Short form for tight spaces like a table on the floor map: "8m", "1h 35m". */
export function formatDurationShort(minutes: number) {
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

/** Groups rows by a string key, preserving first-seen order of the keys. */
export function groupBy<T>(items: T[], key: (item: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k) ?? [];
    list.push(item);
    map.set(k, list);
  }
  return Array.from(map.entries()).map(([title, data]) => ({ title, data }));
}
