/**
 * LekhaPro: Physical Stock Verification & Discrepancy Engine
 * Rule: Strictly < 300 lines.
 * Rule: Quantities in integer thousandths (qty_milli).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { PhysicalStockCountRecord } from './types';

export function getSystemStockQtyMilli(
  db: SqliteDatabase,
  itemId: string,
  godownId: string,
  asOfDate: string
): number {
  const item = db.prepare('SELECT opening_qty_milli FROM stock_items WHERE id = ?').get(itemId) as { opening_qty_milli: number } | undefined;
  let qty = item?.opening_qty_milli || 0;

  const row = db.prepare(`
    SELECT
      SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) AS net_milli
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND sm.godown_id = ? AND sm.voucher_date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
  `).get(itemId, godownId, asOfDate) as { net_milli: number | null };

  if (row && row.net_milli !== null) {
    qty += row.net_milli;
  }
  return qty;
}

export function generatePhysicalCountSheet(
  db: SqliteDatabase,
  godownId: string
): Array<{ itemId: string; itemName: string; unitSymbol: string; systemQtyMilli: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const items = db.prepare(`
    SELECT si.id, si.name, u.symbol AS unit_symbol
    FROM stock_items si
    JOIN units u ON si.unit_id = u.id
    WHERE si.is_active = 1
    ORDER BY si.name ASC
  `).all() as Array<{ id: string; name: string; unit_symbol: string }>;

  return items.map((it) => ({
    itemId: it.id,
    itemName: it.name,
    unitSymbol: it.unit_symbol,
    systemQtyMilli: getSystemStockQtyMilli(db, it.id, godownId, today)
  }));
}

export function recordPhysicalStockCount(
  db: SqliteDatabase,
  input: {
    godownId: string;
    itemId: string;
    countDate: string;
    physicalQtyMilli: number;
    reasonCode?: 'damage' | 'theft' | 'expiry' | 'counting_error' | 'normal_loss' | 'other';
    verifiedBy?: string;
    autoCreateAdjustmentVoucher?: boolean;
    context?: any;
  }
): PhysicalStockCountRecord {
  const systemQtyMilli = getSystemStockQtyMilli(db, input.itemId, input.godownId, input.countDate);
  const varianceQtyMilli = input.physicalQtyMilli - systemQtyMilli;

  const id = `psc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  let adjustmentVoucherId: string | null = null;

  return withAudit<PhysicalStockCountRecord>({
    db,
    entityType: 'physical_stock_count',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      // Create adjustment voucher if variance exists and requested
      if (input.autoCreateAdjustmentVoucher && varianceQtyMilli !== 0) {
        adjustmentVoucherId = `vch_adj_${crypto.randomUUID()}`;
        const item = db.prepare('SELECT standard_purchase_rate_paise, opening_rate_paise FROM stock_items WHERE id = ?').get(input.itemId) as any;
        const rate = item?.standard_purchase_rate_paise || item?.opening_rate_paise || 0;
        const absQty = Math.abs(varianceQtyMilli);
        const amountPaise = Math.round((absQty * rate) / 1000);
        const movType = varianceQtyMilli > 0 ? 'IN' : 'OUT';

        // Check if Physical Stock voucher type exists; seed if absent
        const vType = db.prepare("SELECT id FROM voucher_types WHERE name = 'Physical Stock'").get() as { id: string } | undefined;
        const vTypeId = vType ? vType.id : 'vtype_physical_stock';
        if (!vType) {
          db.prepare(`
            INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, next_number, is_default, affects_stock, affects_accounts, is_order)
            VALUES (?, 'Physical Stock', 'Journal', 'Auto', 1, 1, 1, 0, 0)
          `).run(vTypeId);
        }

        db.prepare(`
          INSERT INTO vouchers (
            id, voucher_type_id, voucher_type, voucher_number, date,
            narration, total_paise, is_cancelled, created_at, updated_at
          ) VALUES (?, ?, 'Physical Stock', ?, ?, ?, ?, 0, ?, ?)
        `).run(
          adjustmentVoucherId, vTypeId, `ADJ-${Date.now().toString().slice(-6)}`,
          input.countDate, `Physical stock variance: ${input.reasonCode || 'adjustment'}`,
          amountPaise, now, now
        );

        db.prepare(`
          INSERT INTO stock_movements (
            id, voucher_id, voucher_entry_index, item_id, godown_id,
            movement_type, qty_milli, rate_paise, amount_paise, total_paise, voucher_date
          ) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          `sm_${crypto.randomUUID()}`, adjustmentVoucherId, input.itemId,
          input.godownId, movType, absQty, rate, amountPaise, amountPaise, input.countDate
        );
      }

      db.prepare(`
        INSERT INTO physical_stock_counts (
          id, godown_id, item_id, count_date, system_qty_milli, physical_qty_milli,
          variance_qty_milli, reason_code, adjustment_voucher_id, verified_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, input.godownId, input.itemId, input.countDate, systemQtyMilli,
        input.physicalQtyMilli, varianceQtyMilli, input.reasonCode || null,
        adjustmentVoucherId, input.verifiedBy || null, now
      );

      return db.prepare('SELECT * FROM physical_stock_counts WHERE id = ?').get(id) as PhysicalStockCountRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getPhysicalStockDiscrepancies(
  db: SqliteDatabase,
  filters: { godownId?: string; fromDate?: string; toDate?: string }
): PhysicalStockCountRecord[] {
  let sql = 'SELECT * FROM physical_stock_counts WHERE variance_qty_milli != 0';
  const params: any[] = [];

  if (filters.godownId) {
    sql += ' AND godown_id = ?';
    params.push(filters.godownId);
  }
  if (filters.fromDate) {
    sql += ' AND count_date >= ?';
    params.push(filters.fromDate);
  }
  if (filters.toDate) {
    sql += ' AND count_date <= ?';
    params.push(filters.toDate);
  }

  sql += ' ORDER BY count_date DESC, created_at DESC';
  return db.prepare(sql).all(...params) as PhysicalStockCountRecord[];
}
