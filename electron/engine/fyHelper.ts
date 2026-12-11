import type { SqliteDatabase } from '../db/types';

export interface FyDescriptor {
  id: string;
  label: string;
  startDate: string;
  endDate: string;
}

/**
 * Returns the Indian Financial Year (Apr 1 - Mar 31) containing `isoDate`.
 */
export function getFyForIsoDate(isoDate: string): FyDescriptor {
  const safe = /^\d{4}-\d{2}-\d{2}/.test(isoDate) ? isoDate.slice(0, 10) : '2026-04-01';
  const year = parseInt(safe.slice(0, 4), 10);
  const month = parseInt(safe.slice(5, 7), 10);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  const shortEnd = String(endYear).slice(-2);
  return {
    id: `fy_${startYear}_${shortEnd}`,
    label: `FY ${startYear}-${shortEnd}`,
    startDate: `${startYear}-04-01`,
    endDate: `${endYear}-03-31`
  };
}

/**
 * Ensures the `financial_years` row for `isoDate` exists in the database.
 */
export function ensureFinancialYearForDate(db: SqliteDatabase, isoDate: string): FyDescriptor {
  const fy = getFyForIsoDate(isoDate);
  db.prepare(`
    INSERT OR IGNORE INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `).run(fy.id, fy.label, fy.startDate, fy.endDate);
  return fy;
}

/**
 * Scans settings and posted vouchers so every financial year in the book is listed.
 */
export function syncFinancialYearsFromBooks(db: SqliteDatabase): void {
  const settings = db
    .prepare('SELECT financial_year_start, books_beginning_from FROM settings LIMIT 1')
    .get() as { financial_year_start?: string; books_beginning_from?: string } | undefined;

  if (settings?.financial_year_start) {
    ensureFinancialYearForDate(db, settings.financial_year_start);
  }
  if (settings?.books_beginning_from) {
    ensureFinancialYearForDate(db, settings.books_beginning_from);
  }

  const voucherDates = db
    .prepare('SELECT DISTINCT substr(date, 1, 10) as dt FROM vouchers WHERE is_cancelled = 0 AND date IS NOT NULL')
    .all() as Array<{ dt: string }>;

  for (const row of voucherDates) {
    if (row.dt) ensureFinancialYearForDate(db, row.dt);
  }
}
