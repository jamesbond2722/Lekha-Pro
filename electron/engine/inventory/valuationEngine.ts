/**
 * LekhaPro: Stock Valuation Engine (FIFO, Weighted Average, Back-dated COGS Restatement)
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (all integer paise), quantities in integer thousandths (qty_milli).
 */

import type { SqliteDatabase } from '../../db/types';
import type { ValuationLot } from './types';

export interface ItemValuationResult {
  itemId: string;
  valuationMethod: string;
  closingQtyMilli: number;
  closingValuePaise: number;
  effectiveUnitRatePaise: number;
  totalCogsPaise: number;
  remainingLots?: ValuationLot[];
}

export function computeItemValuationFifo(
  db: SqliteDatabase,
  itemId: string,
  asOfDate: string
): ItemValuationResult {
  const item = db.prepare('SELECT opening_qty_milli, opening_rate_paise, opening_value_paise FROM stock_items WHERE id = ?')
    .get(itemId) as { opening_qty_milli: number; opening_rate_paise: number; opening_value_paise: number } | undefined;

  const lots: ValuationLot[] = [];
  let totalCogsPaise = 0;

  // 1. Opening stock lot
  if (item && item.opening_qty_milli > 0) {
    lots.push({
      movementId: 'opening',
      date: '1970-01-01',
      qtyRemainingMilli: item.opening_qty_milli,
      ratePaise: item.opening_rate_paise || Math.round((item.opening_value_paise * 1000) / item.opening_qty_milli)
    });
  }

  // 2. Chronological movements
  const movements = db.prepare(`
    SELECT sm.id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.amount_paise, sm.voucher_date
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND sm.voucher_date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY sm.voucher_date ASC, sm.rowid ASC
  `).all(itemId, asOfDate) as any[];

  for (const mov of movements) {
    if (mov.movement_type === 'IN') {
      lots.push({
        movementId: mov.id,
        date: mov.voucher_date,
        qtyRemainingMilli: mov.qty_milli,
        ratePaise: mov.rate_paise
      });
    } else {
      // OUT movement: consume from earliest available lot (FIFO)
      let req = mov.qty_milli;
      for (const lot of lots) {
        if (req <= 0) break;
        if (lot.qtyRemainingMilli <= 0) continue;

        const take = Math.min(lot.qtyRemainingMilli, req);
        lot.qtyRemainingMilli -= take;
        req -= take;
        totalCogsPaise += Math.round((take * lot.ratePaise) / 1000);
      }
    }
  }

  const remainingLots = lots.filter((l) => l.qtyRemainingMilli > 0);
  const closingQtyMilli = remainingLots.reduce((sum, l) => sum + l.qtyRemainingMilli, 0);
  const closingValuePaise = remainingLots.reduce((sum, l) => sum + Math.round((l.qtyRemainingMilli * l.ratePaise) / 1000), 0);
  const effectiveUnitRatePaise = closingQtyMilli > 0 ? Math.round((closingValuePaise * 1000) / closingQtyMilli) : 0;

  return {
    itemId,
    valuationMethod: 'FIFO',
    closingQtyMilli,
    closingValuePaise,
    effectiveUnitRatePaise,
    totalCogsPaise,
    remainingLots
  };
}

export function computeItemValuationWeightedAvg(
  db: SqliteDatabase,
  itemId: string,
  asOfDate: string
): ItemValuationResult {
  const item = db.prepare('SELECT opening_qty_milli, opening_rate_paise, opening_value_paise FROM stock_items WHERE id = ?')
    .get(itemId) as { opening_qty_milli: number; opening_rate_paise: number; opening_value_paise: number } | undefined;

  let currQty = item?.opening_qty_milli || 0;
  let currVal = item?.opening_value_paise || (currQty > 0 ? Math.round((currQty * (item?.opening_rate_paise || 0)) / 1000) : 0);
  let totalCogsPaise = 0;

  const movements = db.prepare(`
    SELECT sm.id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.amount_paise, sm.voucher_date
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE sm.item_id = ? AND sm.voucher_date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY sm.voucher_date ASC, sm.rowid ASC
  `).all(itemId, asOfDate) as any[];

  for (const mov of movements) {
    if (mov.movement_type === 'IN') {
      currQty += mov.qty_milli;
      currVal += mov.amount_paise;
    } else {
      const avgRate = currQty > 0 ? Math.round((currVal * 1000) / currQty) : 0;
      const issueVal = Math.round((mov.qty_milli * avgRate) / 1000);
      currQty -= mov.qty_milli;
      currVal = Math.max(0, currVal - issueVal);
      totalCogsPaise += issueVal;
    }
  }

  const effectiveUnitRatePaise = currQty > 0 ? Math.round((currVal * 1000) / currQty) : 0;

  return {
    itemId,
    valuationMethod: 'WEIGHTED_AVG',
    closingQtyMilli: currQty,
    closingValuePaise: currVal,
    effectiveUnitRatePaise,
    totalCogsPaise
  };
}

export function recalculateCogsAndValuation(
  db: SqliteDatabase,
  itemId: string,
  fromDate: string
): { updatedOutMovementsCount: number; newCogsPaise: number } {
  const item = db.prepare('SELECT valuation_method FROM stock_items WHERE id = ?').get(itemId) as { valuation_method: string } | undefined;
  const method = item?.valuation_method || 'FIFO';
  const today = new Date().toISOString().slice(0, 10);

  // Compute fresh FIFO or Weighted Average trace
  let updatedCount = 0;
  let newCogsPaise = 0;

  const updateStmt = db.prepare('UPDATE stock_movements SET rate_paise = ?, amount_paise = ?, total_paise = ? WHERE id = ?');

  const tx = db.transaction(() => {
    if (method === 'WEIGHTED_AVG') {
      const res = computeItemValuationWeightedAvg(db, itemId, today);
      newCogsPaise = res.totalCogsPaise;
    } else {
      // FIFO
      const lots: ValuationLot[] = [];
      const itemRow = db.prepare('SELECT opening_qty_milli, opening_rate_paise, opening_value_paise FROM stock_items WHERE id = ?').get(itemId) as any;
      if (itemRow && itemRow.opening_qty_milli > 0) {
        lots.push({
          movementId: 'opening',
          date: '1970-01-01',
          qtyRemainingMilli: itemRow.opening_qty_milli,
          ratePaise: itemRow.opening_rate_paise || Math.round((itemRow.opening_value_paise * 1000) / itemRow.opening_qty_milli)
        });
      }

      const allMovs = db.prepare(`
        SELECT sm.id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.voucher_date
        FROM stock_movements sm
        JOIN vouchers v ON sm.voucher_id = v.id
        WHERE sm.item_id = ? AND v.is_cancelled = 0 AND v.is_optional = 0
        ORDER BY sm.voucher_date ASC, sm.rowid ASC
      `).all(itemId) as any[];

      for (const m of allMovs) {
        if (m.movement_type === 'IN') {
          lots.push({ movementId: m.id, date: m.voucher_date, qtyRemainingMilli: m.qty_milli, ratePaise: m.rate_paise });
        } else {
          let req = m.qty_milli;
          let costPaise = 0;
          for (const lot of lots) {
            if (req <= 0) break;
            if (lot.qtyRemainingMilli <= 0) continue;
            const take = Math.min(lot.qtyRemainingMilli, req);
            lot.qtyRemainingMilli -= take;
            req -= take;
            costPaise += Math.round((take * lot.ratePaise) / 1000);
          }
          newCogsPaise += costPaise;
          if (m.voucher_date >= fromDate) {
            const effectiveRate = Math.round((costPaise * 1000) / m.qty_milli);
            updateStmt.run(effectiveRate, costPaise, costPaise, m.id);
            updatedCount++;
          }
        }
      }
    }
  });

  tx();
  return { updatedOutMovementsCount: updatedCount, newCogsPaise };
}

export function getTotalClosingStockValue(db: SqliteDatabase, asOfDate: string): number {
  const items = db.prepare('SELECT id, valuation_method FROM stock_items WHERE is_active = 1').all() as Array<{ id: string; valuation_method: string }>;
  let totalValue = 0;

  for (const it of items) {
    if (it.valuation_method === 'WEIGHTED_AVG') {
      const res = computeItemValuationWeightedAvg(db, it.id, asOfDate);
      totalValue += res.closingValuePaise;
    } else {
      const res = computeItemValuationFifo(db, it.id, asOfDate);
      totalValue += res.closingValuePaise;
    }
  }

  return totalValue;
}
