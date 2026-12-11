import type { SqliteDatabase } from '../db/types';
import type { VoucherSeriesRecord } from './voucherSeries';

/** Indian financial year code, e.g. 2026-05-10 -> 26-27. */
export function getFinancialYearCode(dateStr: string): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  return month >= 4
    ? `${String(year).slice(-2)}-${String(year + 1).slice(-2)}`
    : `${String(year - 1).slice(-2)}-${String(year).slice(-2)}`;
}

/** Builds the printed number: PREFIX/FY/0001SUFFIX (FY only when a date is known). */
export function formatVoucherNumber(
  series: VoucherSeriesRecord,
  sequence: number,
  voucherDate?: string,
  explicitFyCode?: string
): string {
  const isPlainNumeric = !series.prefix && !series.suffix && series.width === 0 && series.restart === 'never';
  if (isPlainNumeric) return String(sequence);
  const padded = String(sequence).padStart(series.width || 4, '0');
  const prefix = series.prefix || '';
  const prefixPart = prefix && !prefix.endsWith('/') ? `${prefix}/` : prefix;
  const fyCode = explicitFyCode || (voucherDate ? getFinancialYearCode(voucherDate) : '');
  const fyPart = fyCode ? `${fyCode}/` : '';
  return `${prefixPart}${fyPart}${padded}${series.suffix || ''}`;
}

/**
 * Finds sequence numbers that are missing inside a series.
 * Cancelled vouchers keep their number, so a genuine gap means a number was never used.
 */
export function detectVoucherNumberGaps(
  db: SqliteDatabase,
  seriesId: string,
  getSeriesFn: (db: SqliteDatabase, id: string) => VoucherSeriesRecord | null
): { seriesId: string; missingNumbers: string[]; highestNumber: number } {
  const series = getSeriesFn(db, seriesId);
  if (!series) {
    throw new Error(`Voucher series "${seriesId}" does not exist.`);
  }

  const rows = db
    .prepare('SELECT voucher_number FROM vouchers WHERE series_id = ?')
    .all(seriesId) as { voucher_number: string }[];

  const used = new Set<number>();
  let highest = 0;
  let fyCode = '';
  const prefix = series.prefix || '';
  const suffix = series.suffix || '';

  for (const row of rows) {
    let body = row.voucher_number || '';
    const fyMatch = /(\d{2}-\d{2})\//.exec(body);
    if (fyMatch && !fyCode) fyCode = fyMatch[1];
    if (prefix && body.startsWith(prefix)) body = body.slice(prefix.length);
    if (suffix && body.endsWith(suffix)) body = body.slice(0, -suffix.length);
    const match = /(\d+)\s*$/.exec(body);
    if (!match) continue;
    const n = parseInt(match[1], 10);
    used.add(n);
    if (n > highest) highest = n;
  }

  const missing: string[] = [];
  for (let n = series.start_no; n <= highest; n++) {
    if (!used.has(n)) missing.push(formatVoucherNumber(series, n, undefined, fyCode));
  }

  return { seriesId, missingNumbers: missing, highestNumber: highest };
}
