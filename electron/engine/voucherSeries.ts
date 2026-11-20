/**
 * LekhaPro: Voucher Numbering Series Engine
 * Rule: Strictly < 300 lines.
 * Rule: Gap-less sequential numbering allocated inside posting transaction.
 * Rule: Cancelled numbers are retained for GST traceability.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';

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
  created_at?: string;
  updated_at?: string;
}

export interface AllocateNumberParams {
  seriesId?: string;
  voucherType: string;
  fyId?: string;
  manualNumber?: string;
}

export interface AllocateNumberResult {
  seriesId: string;
  voucherNumber: string;
}

export function allocateNextVoucherNumber(
  db: SqliteDatabase,
  params: AllocateNumberParams
): AllocateNumberResult {
  let series: VoucherSeriesRecord | undefined;

  if (params.seriesId) {
    series = db.prepare('SELECT * FROM voucher_series WHERE id = ?').get(params.seriesId) as VoucherSeriesRecord | undefined;
  }

  if (!series && params.fyId) {
    series = db.prepare(`
      SELECT * FROM voucher_series 
      WHERE voucher_type = ? AND fy_id = ? AND is_default = 1
      LIMIT 1
    `).get(params.voucherType, params.fyId) as VoucherSeriesRecord | undefined;
  }

  if (!series) {
    series = db.prepare(`
      SELECT * FROM voucher_series 
      WHERE voucher_type = ? AND is_default = 1
      LIMIT 1
    `).get(params.voucherType) as VoucherSeriesRecord | undefined;
  }

  // Fallback: create default series if none exists
  if (!series) {
    const defaultId = `ser_${params.voucherType.toLowerCase()}_default`;
    const prefix = `${params.voucherType.slice(0, 3).toUpperCase()}/`;
    db.prepare(`
      INSERT OR IGNORE INTO voucher_series (id, voucher_type, name, prefix, suffix, start_no, current_no, width, method, restart, is_default)
      VALUES (?, ?, ?, ?, '', 1, 0, 3, 'auto', 'yearly', 1)
    `).run(defaultId, params.voucherType, `Default ${params.voucherType}`, prefix);

    series = db.prepare('SELECT * FROM voucher_series WHERE id = ?').get(defaultId) as VoucherSeriesRecord;
  }

  if (series.method === 'manual') {
    if (!params.manualNumber || !params.manualNumber.trim()) {
      throw new Error(`Voucher series "${series.name}" is set to manual numbering. Please provide a voucher number.`);
    }
    const cleanNo = params.manualNumber.trim();
    // Verify uniqueness
    const dup = db.prepare('SELECT id FROM vouchers WHERE series_id = ? AND voucher_number = ?').get(series.id, cleanNo);
    if (dup) {
      throw new Error(`Voucher number "${cleanNo}" already exists in series "${series.name}". Duplicate voucher numbers are prohibited.`);
    }
    return { seriesId: series.id, voucherNumber: cleanNo };
  }

  if (series.method === 'none') {
    return { seriesId: series.id, voucherNumber: params.manualNumber?.trim() || '' };
  }

  // Auto numbering (gap-less sequence within transaction)
  const nextNum = Math.max(series.current_no + 1, series.start_no);
  db.prepare(`
    UPDATE voucher_series 
    SET current_no = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(nextNum, series.id);

  const paddedNum = String(nextNum).padStart(series.width, '0');
  const voucherNumber = `${series.prefix || ''}${paddedNum}${series.suffix || ''}`;

  return {
    seriesId: series.id,
    voucherNumber
  };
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
