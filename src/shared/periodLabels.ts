/**
 * periodLabels.ts
 * Turns internal period codes and ISO dates into text a shopkeeper can read.
 * Pure functions - no React, no database. Never throws: text it cannot
 * understand is returned unchanged so a screen never goes blank.
 */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function monthName(month: number): string | null {
  return Number.isInteger(month) && month >= 1 && month <= 12 ? MONTH_NAMES[month - 1] : null;
}

/**
 * '032026' -> 'March 2026'   (MMYYYY, the GST return period code)
 * '2026-03' -> 'March 2026'  (YYYY-MM)
 * Anything else is returned as it came in.
 */
export function formatPeriodLabel(period: string): string {
  const text = (period ?? '').trim();
  let m = /^(\d{2})(\d{4})$/.exec(text);
  if (m) {
    const name = monthName(Number(m[1]));
    return name ? `${name} ${m[2]}` : period;
  }
  m = /^(\d{4})-(\d{2})$/.exec(text);
  if (m) {
    const name = monthName(Number(m[2]));
    return name ? `${name} ${m[1]}` : period;
  }
  return period;
}

function isRealDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * '2026-04-14' -> '14-04-2026'. Also accepts '2026-04-14T10:30:00Z' (date part only).
 * Text already in DD-MM-YYYY, empty text, or anything unreadable is returned as it came in.
 */
export function formatDisplayDate(date: string): string {
  const text = (date ?? '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(text);
  if (!m) return date;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return isRealDate(year, month, day) ? `${m[3]}-${m[2]}-${m[1]}` : date;
}
