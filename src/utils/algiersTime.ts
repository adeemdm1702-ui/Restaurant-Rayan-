import type { Timestamp } from 'firebase/firestore';

const ALGIERS_TZ = 'Africa/Algiers';

/**
 * Returns YYYY-MM-DD for the current day strictly in Africa/Algiers timezone.
 */
export function getAlgiersDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ALGIERS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD dateKey into an Arabic display date in Africa/Algiers.
 */
export function formatDateKeyArabic(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('ar-DZ', {
    timeZone: ALGIERS_TZ,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(utcMidday);
}

/**
 * Formats a Firestore Timestamp or Date into an Arabic date+time string in Africa/Algiers.
 */
export function formatTimestampArabic(ts?: Timestamp | Date | null): string {
  if (!ts) return 'الآن';
  const dateObj =
    ts instanceof Date
      ? ts
      : typeof (ts as Timestamp).toDate === 'function'
      ? (ts as Timestamp).toDate()
      : null;
  if (!dateObj) return '—';
  return new Intl.DateTimeFormat('ar-DZ', {
    timeZone: ALGIERS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dateObj);
}

/**
 * Formats an integer amount in Algerian Dinars with clear tabular spacing.
 */
export function formatDzd(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} دج`;
}
