/**
 * LekhaPro: Voucher Numbering Series Engine
 * Rule: Strictly < 300 lines.
 * Rule: Gap-less sequential numbering allocated inside posting transaction.
 * Rule: Cancelled numbers are retained for GST traceability.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import {
  getFinancialYearCode,
  formatVoucherNumber,
  detectVoucherNumberGaps as detectGapsHelper
} from './voucherSeriesFormatter';

export { getFinancialYearCode };

export interface VoucherSeriesRecord {
  id: string;
  voucher_type: string;
  name: string;
  prefix: string;
  suffix: string;
  start_no: number;
  current_no: number;
  width: number;
  fy_id: string | null;
  method: 'auto' | 'manual' | 'none';
  restart: 'yearly' | 'never';
  is_default: number;
  /** Financial year code (e.g. 26-27) the counter currently belongs to. */
  last_fy_code?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AllocateNumberParams {
  seriesId?: string;
  voucherType: string;
  /** Voucher date (YYYY-MM-DD). Drives the financial-year part of the number. */
  voucherDate?: string;
  fyId?: string;
  /** Manual number typed by the user (manual series only). */
  manualNumber?: string;
  /** Alias used by the posting engine for a caller-supplied number. */
  requestedNumber?: string;
  preserveRequestedNumber?: boolean;
}

export interface AllocateNumberResult {
  seriesId: string;
  voucherNumber: string;
}

function resolveFyId(db: SqliteDatabase, voucherDate?: string, explicitFyId?: string): string | null {
  if (explicitFyId) return explicitFyId;
  if (!voucherDate) return null;
  try {
    const row = db
      .prepare('SELECT id FROM financial_years WHERE start_date <= ? AND end_date >= ? LIMIT 1')
      .get(voucherDate, voucherDate) as { id: string } | undefined;
    return row?.id || null;
  } catch {
    return null;
  }
}

function resolveSeries(
  db: SqliteDatabase,
  params: AllocateNumberParams,
  fyId: string | null
): VoucherSeriesRecord {
  let series: VoucherSeriesRecord | undefined;

  if (params.seriesId) {
    series = db.prepare('SELECT * FROM voucher_series WHERE id = ?').get(params.seriesId) as
      | VoucherSeriesRecord
      | undefined;
  }

  if (!series && fyId) {
    series = db
      .prepare(
        `SELECT * FROM voucher_series
         WHERE voucher_type = ? AND fy_id = ? AND is_default = 1
         LIMIT 1`
      )
      .get(params.voucherType, fyId) as VoucherSeriesRecord | undefined;
  }

  if (!series) {
    series = db
      .prepare(
        `SELECT * FROM voucher_series
         WHERE voucher_type = ? AND is_default = 1
         LIMIT 1`
      )
      .get(params.voucherType) as VoucherSeriesRecord | undefined;
  }

  // Create a default series if none exists for this type
  if (!series) {
    const defaultId = `ser_${params.voucherType.toLowerCase().replace(/\s+/g, '_')}_default`;
    const prefix = `${params.voucherType.slice(0, 3).toUpperCase()}/`;
    db.prepare(`
      INSERT OR IGNORE INTO voucher_series (id, voucher_type, name, prefix, suffix, start_no, current_no, width, method, restart, is_default)
      VALUES (?, ?, ?, ?, '', 1, 0, 4, 'auto', 'yearly', 1)
    `).run(defaultId, params.voucherType, `Default ${params.voucherType}`, prefix);

    series = db.prepare('SELECT * FROM voucher_series WHERE id = ?').get(defaultId) as VoucherSeriesRecord;
  }

  return series!;
}

/**
 * Returns the number that WILL be allocated next, without consuming it.
 * The screen shows this; the posting engine remains the only writer.
 */
export function peekNextVoucherNumber(
  db: SqliteDatabase,
  params: AllocateNumberParams
): AllocateNumberResult {
  const fyId = resolveFyId(db, params.voucherDate, params.fyId);
  const series = resolveSeries(db, params, fyId);

  if (series.method === 'manual' || series.method === 'none') {
    return { seriesId: series.id, voucherNumber: '' };
  }

  let currentNo = series.current_no;
  const fyCode = params.voucherDate ? getFinancialYearCode(params.voucherDate) : '';
  if (
    series.restart === 'yearly' &&
    fyCode &&
    series.last_fy_code &&
    series.last_fy_code !== fyCode
  ) {
    currentNo = series.start_no - 1;
  }

  const nextNum = Math.max(currentNo + 1, series.start_no);
  return { seriesId: series.id, voucherNumber: formatVoucherNumber(series, nextNum, params.voucherDate) };
}

export function allocateNextVoucherNumber(
  db: SqliteDatabase,
  params: AllocateNumberParams
): AllocateNumberResult {
  const fyId = resolveFyId(db, params.voucherDate, params.fyId);
  const series = resolveSeries(db, params, fyId);
  const manualNumber = params.manualNumber ?? params.requestedNumber;

  if (params.preserveRequestedNumber && params.requestedNumber?.trim()) {
    return { seriesId: series.id, voucherNumber: params.requestedNumber.trim() };
  }

  if (series.method === 'manual') {
    if (!manualNumber || !manualNumber.trim()) {
      throw new Error(
        `Voucher series "${series.name}" is set to manual numbering. Please provide a voucher number.`
      );
    }
    const cleanNo = manualNumber.trim();
    const dup = db
      .prepare('SELECT id FROM vouchers WHERE series_id = ? AND voucher_number = ?')
      .get(series.id, cleanNo);
    if (dup) {
      throw new Error(
        `Voucher number "${cleanNo}" already exists in series "${series.name}". Duplicate voucher numbers are prohibited.`
      );
    }
    return { seriesId: series.id, voucherNumber: cleanNo };
  }

  if (series.method === 'none') {
    return { seriesId: series.id, voucherNumber: manualNumber?.trim() || '' };
  }

  // Auto numbering. The series restarts each financial year when it is marked
  // `yearly`, so the FY part of the number and the counter always agree.
  let currentNo = series.current_no;
  const fyCode = params.voucherDate ? getFinancialYearCode(params.voucherDate) : '';
  if (
    series.restart === 'yearly' &&
    fyCode &&
    series.last_fy_code &&
    series.last_fy_code !== fyCode
  ) {
    currentNo = series.start_no - 1;
  }

  const nextNum = Math.max(currentNo + 1, series.start_no);
  db.prepare(`
    UPDATE voucher_series
    SET current_no = ?,
        fy_id = COALESCE(?, fy_id),
        last_fy_code = COALESCE(?, last_fy_code),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(nextNum, fyId, fyCode || null, series.id);

  return {
    seriesId: series.id,
    voucherNumber: formatVoucherNumber(series, nextNum, params.voucherDate)
  };
}

/**
 * Finds sequence numbers that are missing inside a series.
 */
export function detectVoucherNumberGaps(
  db: SqliteDatabase,
  seriesId: string
): { seriesId: string; missingNumbers: string[]; highestNumber: number } {
  return detectGapsHelper(db, seriesId, getVoucherSeriesById);
}

export function getAllVoucherSeries(db: SqliteDatabase): VoucherSeriesRecord[] {
  return db.prepare('SELECT * FROM voucher_series ORDER BY voucher_type ASC, name ASC').all() as VoucherSeriesRecord[];
}

export function getVoucherSeriesById(db: SqliteDatabase, id: string): VoucherSeriesRecord | null {
  const row = db.prepare('SELECT * FROM voucher_series WHERE id = ?').get(id) as VoucherSeriesRecord | undefined;
  return row || null;
}

export function saveVoucherSeries(db: SqliteDatabase, series: Partial<VoucherSeriesRecord>): VoucherSeriesRecord {
  const id = series.id || `ser_${crypto.randomUUID()}`;
  const vType = series.voucher_type || 'Sales';
  const isDefault = series.is_default ? 1 : 0;

  if (isDefault) {
    db.prepare('UPDATE voucher_series SET is_default = 0 WHERE voucher_type = ? AND id != ?').run(vType, id);
  }

  db.prepare(`
    INSERT INTO voucher_series (
      id, voucher_type, name, prefix, suffix, start_no, current_no, width,
      fy_id, method, restart, is_default, updated_at
    ) VALUES (
      @id, @voucher_type, @name, @prefix, @suffix, @start_no, @current_no, @width,
      @fy_id, @method, @restart, @is_default, CURRENT_TIMESTAMP
    )
    ON CONFLICT(id) DO UPDATE SET
      voucher_type = excluded.voucher_type,
      name = excluded.name,
      prefix = excluded.prefix,
      suffix = excluded.suffix,
      start_no = excluded.start_no,
      width = excluded.width,
      fy_id = excluded.fy_id,
      method = excluded.method,
      restart = excluded.restart,
      is_default = excluded.is_default,
      updated_at = CURRENT_TIMESTAMP
  `).run({
    id,
    voucher_type: vType,
    name: series.name || 'Custom Series',
    prefix: series.prefix || '',
    suffix: series.suffix || '',
    start_no: series.start_no ?? 1,
    current_no: series.current_no ?? 0,
    width: series.width ?? 4,
    fy_id: series.fy_id ?? null,
    method: series.method || 'auto',
    restart: series.restart || 'yearly',
    is_default: isDefault
  });

  return getVoucherSeriesById(db, id)!;
}
