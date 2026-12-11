/**
 * LekhaPro: Batches & FEFO Engine
 * Rule: Strictly < 300 lines.
 * Rule: Quantities in integer thousandths (qty_milli), money in integer paise.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { BatchRecord, BatchStock } from './types';

export function createOrGetBatch(
  db: SqliteDatabase,
  input: {
    itemId: string;
    batchNo: string;
    mfgDate?: string | null;
    expiryDate: string;
    mrpPaise?: number;
    context?: any;
  }
): BatchRecord {
  const existing = db.prepare('SELECT * FROM batches WHERE item_id = ? AND batch_no = ?')
    .get(input.itemId, input.batchNo) as BatchRecord | undefined;

  if (existing) return existing;

  const id = `btc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<BatchRecord>({
    db,
    entityType: 'batch',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO batches (id, item_id, batch_no, mfg_date, expiry_date, mrp_paise, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, input.itemId, input.batchNo, input.mfgDate || null,
        input.expiryDate, Math.round(input.mrpPaise || 0), now, now
      );
      return db.prepare('SELECT * FROM batches WHERE id = ?').get(id) as BatchRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function recordBatchMovement(
  db: SqliteDatabase,
  input: {
    batchId: string;
    godownId: string;
    voucherId: string;
    movementType: 'IN' | 'OUT';
    qtyMilli: number;
    date: string;
  }
): void {
  if (input.qtyMilli <= 0) throw new Error('Batch movement qty must be positive.');
  const id = `bm_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO batch_movements (id, batch_id, godown_id, voucher_id, movement_type, qty_milli, date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.batchId, input.godownId, input.voucherId, input.movementType, input.qtyMilli, input.date, now);
}

export function getFefoBatches(
  db: SqliteDatabase,
  input: {
    itemId: string;
    godownId?: string;
    asOfDate: string;
    requiredQtyMilli: number;
    allowExpired?: boolean;
  }
): { allocations: Array<{ batchId: string; batchNo: string; expiryDate: string; qtyMilli: number }>; fulfilledQtyMilli: number; shortageQtyMilli: number } {
  let sql = `
    SELECT
      b.id AS batch_id,
      b.batch_no,
      b.expiry_date,
      b.mrp_paise,
      bm.godown_id,
      SUM(CASE WHEN bm.movement_type = 'IN' THEN bm.qty_milli ELSE -bm.qty_milli END) AS current_qty_milli
    FROM batches b
    JOIN batch_movements bm ON b.id = bm.batch_id
    LEFT JOIN vouchers v ON v.id = bm.voucher_id
    WHERE b.item_id = ? AND bm.date <= ? AND (v.id IS NULL OR (v.is_cancelled = 0 AND v.is_optional = 0))
  `;
  const params: any[] = [input.itemId, input.asOfDate];

  if (input.godownId) {
    sql += ' AND bm.godown_id = ?';
    params.push(input.godownId);
  }

  sql += ' GROUP BY b.id, bm.godown_id HAVING current_qty_milli > 0 ORDER BY b.expiry_date ASC';

  const rows = db.prepare(sql).all(...params) as Array<{
    batch_id: string;
    batch_no: string;
    expiry_date: string;
    mrp_paise: number;
    godown_id: string;
    current_qty_milli: number;
  }>;

  let remaining = input.requiredQtyMilli;
  const allocations: Array<{ batchId: string; batchNo: string; expiryDate: string; qtyMilli: number }> = [];

  for (const row of rows) {
    if (remaining <= 0) break;
    const isExpired = row.expiry_date < input.asOfDate;
    if (isExpired && !input.allowExpired) continue;

    const alloc = Math.min(row.current_qty_milli, remaining);
    allocations.push({
      batchId: row.batch_id,
      batchNo: row.batch_no,
      expiryDate: row.expiry_date,
      qtyMilli: alloc
    });
    remaining -= alloc;
  }

  return {
    allocations,
    fulfilledQtyMilli: input.requiredQtyMilli - remaining,
    shortageQtyMilli: Math.max(0, remaining)
  };
}

export function getBatchStockReport(
  db: SqliteDatabase,
  filters: { itemId?: string; godownId?: string; asOfDate?: string }
): BatchStock[] {
  const asOfDate = filters.asOfDate || new Date().toISOString().slice(0, 10);
  let sql = `
    SELECT
      b.id AS batch_id,
      b.batch_no,
      b.item_id,
      b.mfg_date,
      b.expiry_date,
      b.mrp_paise,
      bm.godown_id,
      SUM(CASE WHEN bm.movement_type = 'IN' THEN bm.qty_milli ELSE -bm.qty_milli END) AS current_qty_milli
    FROM batches b
    JOIN batch_movements bm ON b.id = bm.batch_id
    LEFT JOIN vouchers v ON v.id = bm.voucher_id
    WHERE bm.date <= ? AND (v.id IS NULL OR (v.is_cancelled = 0 AND v.is_optional = 0))
  `;
  const params: any[] = [asOfDate];

  if (filters.itemId) {
    sql += ' AND b.item_id = ?';
    params.push(filters.itemId);
  }
  if (filters.godownId) {
    sql += ' AND bm.godown_id = ?';
    params.push(filters.godownId);
  }

  sql += ' GROUP BY b.id, bm.godown_id HAVING current_qty_milli > 0 ORDER BY b.expiry_date ASC';

  const rows = db.prepare(sql).all(...params) as any[];
  const asOfTime = new Date(asOfDate).getTime();

  return rows.map((r) => {
    const expTime = new Date(r.expiry_date).getTime();
    const daysToExpiry = Math.round((expTime - asOfTime) / (1000 * 3600 * 24));
    return {
      batchId: r.batch_id,
      batchNo: r.batch_no,
      itemId: r.item_id,
      godownId: r.godown_id,
      currentQtyMilli: r.current_qty_milli,
      mfgDate: r.mfg_date,
      expiryDate: r.expiry_date,
      mrpPaise: r.mrp_paise,
      isExpired: daysToExpiry < 0,
      daysToExpiry
    };
  });
}

export function getExpiryReport(
  db: SqliteDatabase,
  options: { daysThreshold?: number; asOfDate?: string }
): BatchStock[] {
  const threshold = options.daysThreshold ?? 90;
  const stocks = getBatchStockReport(db, { asOfDate: options.asOfDate });
  return stocks.filter((s) => s.daysToExpiry <= threshold);
}
