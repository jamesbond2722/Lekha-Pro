/**
 * LekhaPro: Detailed Inventory Operational Reports
 * - Godown-wise Stock Summary
 * - Stock Item Movement Register
 * - Negative Stock & Batch Expiry Exceptions
 * Rule: Strictly < 300 lines. Zero float money (integer paise & qty_milli).
 */

import type { SqliteDatabase } from '../../db/types';
import { computeAllItemValuations } from './valuationEngine';
import { getExpiryReport } from './batchEngine';

const EXCLUDED_ORDERS = "('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')";

export function getGodownStockSummaryReport(
  db: SqliteDatabase,
  asOfDate: string
): Array<{ godownId: string; godownName: string; itemCount: number; totalQtyMilli: number; totalValuePaise: number }> {
  const godowns = db.prepare('SELECT id, name FROM godowns ORDER BY is_default DESC, name ASC').all() as Array<{ id: string; name: string }>;
  const valuations = computeAllItemValuations(db, asOfDate);

  const opens = db.prepare('SELECT item_id, godown_id, opening_qty_milli FROM item_godown_opening_balances').all() as any[];
  const items = db.prepare('SELECT id, opening_qty_milli FROM stock_items WHERE is_active = 1').all() as any[];
  const movs = db.prepare(`
    SELECT COALESCE(sm.godown_id, 'godown_main') AS godown_id, sm.item_id,
           SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) AS net_milli
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE COALESCE(sm.voucher_date, v.date) <= ?
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
      AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDERS}
    GROUP BY COALESCE(sm.godown_id, 'godown_main'), sm.item_id
  `).all(asOfDate) as any[];

  const allocatedPerItem = new Map<string, number>();
  const qtyMap = new Map<string, Map<string, number>>();
  const addQty = (gid: string, itemId: string, q: number) => {
    const inner = qtyMap.get(gid) || new Map<string, number>();
    inner.set(itemId, (inner.get(itemId) || 0) + q);
    qtyMap.set(gid, inner);
  };

  for (const o of opens) {
    allocatedPerItem.set(o.item_id, (allocatedPerItem.get(o.item_id) || 0) + (o.opening_qty_milli || 0));
    addQty(o.godown_id, o.item_id, o.opening_qty_milli || 0);
  }
  const defaultGid = godowns[0]?.id || 'godown_main';
  for (const it of items) {
    const unalloc = (it.opening_qty_milli || 0) - (allocatedPerItem.get(it.id) || 0);
    if (unalloc !== 0) addQty(defaultGid, it.id, unalloc);
  }
  for (const m of movs) {
    addQty(m.godown_id || defaultGid, m.item_id, m.net_milli || 0);
  }

  return godowns.map((g) => {
    const perItem = qtyMap.get(g.id) || new Map<string, number>();
    let itemCount = 0;
    let totalQtyMilli = 0;
    let totalValuePaise = 0;
    for (const [itemId, q] of perItem.entries()) {
      if (q === 0) continue;
      itemCount++;
      totalQtyMilli += q;
      const val = valuations.get(itemId);
      const rate = val?.effectiveUnitRatePaise || 0;
      if (q > 0 && val?.valuationMethod !== 'AT_ZERO_COST') {
        totalValuePaise += Math.round((q * rate) / 1000);
      }
    }
    return { godownId: g.id, godownName: g.name, itemCount, totalQtyMilli, totalValuePaise };
  });
}

export function getItemMovementRegister(
  db: SqliteDatabase,
  options: { itemId: string; fromDate?: string; toDate?: string }
) {
  const fromDate = options.fromDate || '1900-01-01';
  const toDate = options.toDate || '2099-12-31';
  const item = db.prepare('SELECT id, name, opening_qty_milli, opening_value_paise FROM stock_items WHERE id = ?').get(options.itemId) as any;
  if (!item) return { openingQtyMilli: 0, rows: [], closingQtyMilli: 0 };

  const prior = db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END), 0) AS net_milli
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND COALESCE(sm.voucher_date, v.date) < ?
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
      AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDERS}
  `).get(options.itemId, fromDate) as { net_milli: number };

  const openingQtyMilli = (item.opening_qty_milli || 0) + (prior?.net_milli || 0);
  const movs = db.prepare(`
    SELECT COALESCE(sm.voucher_date, v.date) AS date, v.id AS voucher_id, v.voucher_type,
           v.voucher_number, l.name AS party_name, g.name AS godown_name,
           sm.movement_type, sm.qty_milli, sm.free_qty_milli, sm.rate_paise, sm.amount_paise
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    LEFT JOIN ledgers l ON l.id = v.party_ledger_id
    LEFT JOIN godowns g ON g.id = sm.godown_id
    WHERE sm.item_id = ? AND COALESCE(sm.voucher_date, v.date) BETWEEN ? AND ?
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
      AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDERS}
    ORDER BY date ASC, v.created_at ASC, sm.rowid ASC
  `).all(options.itemId, fromDate, toDate) as any[];

  let running = openingQtyMilli;
  const rows = movs.map((m) => {
    running += m.movement_type === 'IN' ? m.qty_milli : -m.qty_milli;
    return {
      date: m.date,
      voucherId: m.voucher_id,
      voucherType: m.voucher_type,
      voucherNumber: m.voucher_number,
      partyName: m.party_name || '',
      godownName: m.godown_name || 'Main Location',
      movementType: m.movement_type,
      inQtyMilli: m.movement_type === 'IN' ? m.qty_milli : 0,
      outQtyMilli: m.movement_type === 'OUT' ? m.qty_milli : 0,
      freeQtyMilli: m.free_qty_milli || 0,
      ratePaise: m.rate_paise || 0,
      amountPaise: m.amount_paise || 0,
      runningQtyMilli: running
    };
  });
  return { openingQtyMilli, rows, closingQtyMilli: running };
}

export function getNegativeAndExpiryExceptions(db: SqliteDatabase, asOfDate: string) {
  const valuations = computeAllItemValuations(db, asOfDate);
  const names = new Map<string, string>();
  for (const r of db.prepare('SELECT id, name FROM stock_items WHERE is_active = 1').all() as Array<{ id: string; name: string }>) {
    names.set(r.id, r.name);
  }
  const negativeItems = Array.from(valuations.values())
    .filter((v) => v.closingQtyMilli < 0)
    .map((v) => ({ itemId: v.itemId, itemName: names.get(v.itemId) || v.itemId, closingQtyMilli: v.closingQtyMilli }));

  const nearOrExpired = getExpiryReport(db, { daysThreshold: 30, asOfDate });
  return {
    negativeItems,
    expiredBatches: nearOrExpired.filter((b) => b.isExpired),
    nearExpiryBatches: nearOrExpired.filter((b) => !b.isExpired)
  };
}
