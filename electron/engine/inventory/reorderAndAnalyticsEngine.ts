/**
 * LekhaPro: Reorder Engine & ABC Inventory Analytics
 * Rule: Strictly < 300 lines.
 * Rule: Quantities in integer thousandths (qty_milli), money in integer paise.
 */

import type { SqliteDatabase } from '../../db/types';
import type { ReorderAlert, AbcAnalysisItem } from './types';

export function getReorderAlerts(db: SqliteDatabase): ReorderAlert[] {
  const items = db.prepare(`
    SELECT
      si.id,
      si.name,
      si.reorder_level_milli,
      si.reorder_qty_milli,
      si.min_order_qty_milli,
      si.opening_qty_milli,
      COALESCE(SUM(CASE WHEN v.is_cancelled = 0 AND v.is_optional = 0 THEN (CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) ELSE 0 END), 0) AS net_movement_milli
    FROM stock_items si
    LEFT JOIN stock_movements sm ON si.id = sm.item_id
    LEFT JOIN vouchers v ON sm.voucher_id = v.id
    WHERE si.is_active = 1 AND si.reorder_level_milli > 0
    GROUP BY si.id
  `).all() as any[];

  const alerts: ReorderAlert[] = [];

  for (const it of items) {
    const currentStockMilli = (it.opening_qty_milli || 0) + it.net_movement_milli;
    const pendingPoMilli = 0; // Or from pending purchase orders
    const pendingSoMilli = 0;
    const availableStockMilli = currentStockMilli + pendingPoMilli - pendingSoMilli;

    if (availableStockMilli <= it.reorder_level_milli) {
      const shortage = it.reorder_level_milli - availableStockMilli;
      const recommendedOrderMilli = Math.max(it.reorder_qty_milli || 0, it.min_order_qty_milli || 0, shortage);

      alerts.push({
        itemId: it.id,
        itemName: it.name,
        currentStockMilli,
        pendingPoMilli,
        pendingSoMilli,
        availableStockMilli,
        reorderLevelMilli: it.reorder_level_milli,
        recommendedOrderMilli
      });
    }
  }

  return alerts;
}

export function generatePurchaseOrderPayloadFromShortages(
  db: SqliteDatabase
): Array<{ itemId: string; itemName: string; qtyMilli: number; ratePaise: number }> {
  const alerts = getReorderAlerts(db);
  const result: Array<{ itemId: string; itemName: string; qtyMilli: number; ratePaise: number }> = [];

  for (const a of alerts) {
    const item = db.prepare('SELECT standard_purchase_rate_paise, opening_rate_paise FROM stock_items WHERE id = ?').get(a.itemId) as any;
    const rate = item?.standard_purchase_rate_paise || item?.opening_rate_paise || 0;

    result.push({
      itemId: a.itemId,
      itemName: a.itemName,
      qtyMilli: a.recommendedOrderMilli,
      ratePaise: rate
    });
  }

  return result;
}

export function computeAbcAnalysis(
  db: SqliteDatabase,
  options?: { fromDate?: string; toDate?: string }
): AbcAnalysisItem[] {
  let sql = `
    SELECT
      si.id AS item_id,
      si.name AS item_name,
      COALESCE(SUM(sm.qty_milli), 0) AS consumed_qty_milli,
      COALESCE(SUM(sm.amount_paise), 0) AS consumed_value_paise
    FROM stock_items si
    JOIN stock_movements sm ON si.id = sm.item_id
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.movement_type = 'OUT' AND v.is_cancelled = 0 AND v.is_optional = 0
  `;
  const params: any[] = [];

  if (options?.fromDate) {
    sql += ' AND sm.voucher_date >= ?';
    params.push(options.fromDate);
  }
  if (options?.toDate) {
    sql += ' AND sm.voucher_date <= ?';
    params.push(options.toDate);
  }

  sql += ' GROUP BY si.id ORDER BY consumed_value_paise DESC';

  const rows = db.prepare(sql).all(...params) as Array<{
    item_id: string;
    item_name: string;
    consumed_qty_milli: number;
    consumed_value_paise: number;
  }>;

  const totalConsumedValue = rows.reduce((sum, r) => sum + r.consumed_value_paise, 0);
  let cumulative = 0;

  return rows.map((r) => {
    const prevPercent = totalConsumedValue > 0 ? (cumulative / totalConsumedValue) * 100 : 0;
    cumulative += r.consumed_value_paise;
    const cumulativePercent = totalConsumedValue > 0 ? (cumulative / totalConsumedValue) * 100 : 100;
    let category: 'A' | 'B' | 'C' = 'C';

    if (prevPercent < 70) {
      category = 'A';
    } else if (prevPercent < 90) {
      category = 'B';
    }

    return {
      itemId: r.item_id,
      itemName: r.item_name,
      consumedQtyMilli: r.consumed_qty_milli,
      consumedValuePaise: r.consumed_value_paise,
      cumulativeValuePercent: Math.round(cumulativePercent * 100) / 100,
      category
    };
  });
}

export function getSlowMovingAndDeadStock(
  db: SqliteDatabase,
  daysThreshold: number = 60
): Array<{ itemId: string; itemName: string; currentStockMilli: number; lastOutDate: string | null; isDeadStock: boolean }> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysThreshold);
  const cutoffStr = cutoff.toISOString().slice(0, 10);

  const items = db.prepare(`
    SELECT
      si.id,
      si.name,
      si.opening_qty_milli,
      COALESCE(SUM(CASE WHEN v.is_cancelled = 0 AND v.is_optional = 0 THEN (CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) ELSE 0 END), 0) AS net_milli,
      MAX(CASE WHEN v.is_cancelled = 0 AND v.is_optional = 0 AND sm.movement_type = 'OUT' THEN sm.voucher_date ELSE NULL END) AS last_out_date
    FROM stock_items si
    LEFT JOIN stock_movements sm ON si.id = sm.item_id
    LEFT JOIN vouchers v ON sm.voucher_id = v.id
    WHERE si.is_active = 1
    GROUP BY si.id
    HAVING (si.opening_qty_milli + net_milli) > 0
  `).all() as any[];

  return items
    .filter((it) => !it.last_out_date || it.last_out_date < cutoffStr)
    .map((it) => ({
      itemId: it.id,
      itemName: it.name,
      currentStockMilli: it.opening_qty_milli + it.net_milli,
      lastOutDate: it.last_out_date,
      isDeadStock: !it.last_out_date
    }));
}
