/**
 * LekhaPro: Voucher Series Queries
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  allocateNextVoucherNumber,
  peekNextVoucherNumber,
  detectVoucherNumberGaps,
  saveVoucherSeries,
  getAllVoucherSeries,
  getVoucherSeriesById,
  type VoucherSeriesRecord
} from '../../engine/voucherSeries';

export function getAllVoucherSeriesQuery(db: SqliteDatabase): VoucherSeriesRecord[] {
  return getAllVoucherSeries(db);
}

export function getVoucherSeriesByIdQuery(db: SqliteDatabase, id: string): VoucherSeriesRecord | null {
  return getVoucherSeriesById(db, id);
}

export function saveVoucherSeriesQuery(
  db: SqliteDatabase,
  series: Partial<VoucherSeriesRecord>
): VoucherSeriesRecord {
  return saveVoucherSeries(db, series);
}

/** The next number the engine WILL assign (does not consume it). */
export function getNextVoucherNumberQuery(
  db: SqliteDatabase,
  params: { voucherType: string; voucherDate?: string; seriesId?: string }
): { seriesId: string; voucherNumber: string } {
  return peekNextVoucherNumber(db, params);
}

/** Numbers missing inside a series (never silently reused). */
export function getVoucherNumberGapsQuery(
  db: SqliteDatabase,
  seriesId: string
): { seriesId: string; missingNumbers: string[]; highestNumber: number } {
  return detectVoucherNumberGaps(db, seriesId);
}

export { allocateNextVoucherNumber };
