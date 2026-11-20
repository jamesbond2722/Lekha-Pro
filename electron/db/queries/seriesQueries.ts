/**
 * LekhaPro: Voucher Series Queries
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  getAllVoucherSeries,
  getVoucherSeriesById,
  saveVoucherSeries,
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
