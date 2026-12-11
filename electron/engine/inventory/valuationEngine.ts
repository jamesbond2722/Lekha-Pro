/**
 * LekhaPro: Stock Valuation Engine
 * Supports FIFO, LIFO, Weighted Average, Last Purchase, Standard Cost, At Zero Cost.
 * Rule: Strictly < 300 lines. Zero float money (integer paise, qty_milli).
 */

import type { SqliteDatabase } from '../../db/types';
import type { ConcreteValuationMethod } from './types';
import {
  evaluateValuationByMethod,
  resolveEffectiveValuationMethod,
  type ItemSeedMeta,
  type ItemValuationResult,
  type MovementTraceRow
} from './valuationMethods';

export type { ItemSeedMeta, ItemValuationResult };

const EXCLUDED_ORDER_TYPES = "('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')";

export function getCompanyDefaultValuationMethod(db: SqliteDatabase): ConcreteValuationMethod {
  try {
    const row = db
      .prepare('SELECT default_valuation_method FROM settings LIMIT 1')
      .get() as { default_valuation_method?: string | null } | undefined;
    return resolveEffectiveValuationMethod(row?.default_valuation_method, 'WEIGHTED_AVG');
  } catch {
    return 'WEIGHTED_AVG';
  }
}

function fetchMovementsUpTo(db: SqliteDatabase, asOfDate: string, itemId?: string): MovementTraceRow[] {
  const itemSql = itemId ? ' AND sm.item_id = ?' : '';
  const params = itemId ? [itemId, asOfDate] : [asOfDate];
  return db
    .prepare(
      `SELECT sm.id, sm.item_id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.amount_paise,
              COALESCE(sm.voucher_date, v.date) AS eff_date, v.voucher_type
       FROM stock_movements sm
       JOIN vouchers v ON sm.voucher_id = v.id
       WHERE 1=1${itemSql}
         AND COALESCE(sm.voucher_date, v.date) <= ?
         AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
         AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDER_TYPES}
       ORDER BY eff_date ASC, CASE WHEN sm.movement_type = 'IN' THEN 0 ELSE 1 END, v.created_at ASC, sm.rowid ASC`
    )
    .all(...params) as MovementTraceRow[];
}

function getItemSeed(db: SqliteDatabase, itemId: string): ItemSeedMeta | undefined {
  return db
    .prepare(
      `SELECT id, opening_qty_milli, opening_rate_paise, opening_value_paise,
              standard_purchase_rate_paise, valuation_method
       FROM stock_items WHERE id = ?`
    )
    .get(itemId) as ItemSeedMeta | undefined;
}

export function computeItemValuationByMethod(
  db: SqliteDatabase,
  itemId: string,
  asOfDate: string,
  methodOverride?: string | null
): ItemValuationResult {
  const item = getItemSeed(db, itemId);
  const companyDefault = getCompanyDefaultValuationMethod(db);
  const effectiveMethod = resolveEffectiveValuationMethod(
    methodOverride || item?.valuation_method,
    companyDefault
  );
  return evaluateValuationByMethod(effectiveMethod, item, fetchMovementsUpTo(db, asOfDate, itemId));
}

export function computeItemValuationFifo(db: SqliteDatabase, itemId: string, asOfDate: string): ItemValuationResult {
  return computeItemValuationByMethod(db, itemId, asOfDate, 'FIFO');
}

export function computeItemValuationWeightedAvg(db: SqliteDatabase, itemId: string, asOfDate: string): ItemValuationResult {
  return computeItemValuationByMethod(db, itemId, asOfDate, 'WEIGHTED_AVG');
}

export function compareItemValuations(
  db: SqliteDatabase,
  itemId: string,
  asOfDate: string
): Record<ConcreteValuationMethod, ItemValuationResult> {
  const item = getItemSeed(db, itemId);
  const trace = fetchMovementsUpTo(db, asOfDate, itemId);
  return {
    FIFO: evaluateValuationByMethod('FIFO', item, trace),
    LIFO: evaluateValuationByMethod('LIFO', item, trace),
    WEIGHTED_AVG: evaluateValuationByMethod('WEIGHTED_AVG', item, trace),
    LAST_PURCHASE: evaluateValuationByMethod('LAST_PURCHASE', item, trace),
    STANDARD: evaluateValuationByMethod('STANDARD', item, trace),
    AT_ZERO_COST: evaluateValuationByMethod('AT_ZERO_COST', item, trace)
  };
}

export function computeAllItemValuations(
  db: SqliteDatabase,
  asOfDate: string,
  items?: ItemSeedMeta[]
): Map<string, ItemValuationResult> {
  const companyDefault = getCompanyDefaultValuationMethod(db);
  const itemRows =
    items ||
    (db
      .prepare(
        `SELECT id, opening_qty_milli, opening_rate_paise, opening_value_paise,
                standard_purchase_rate_paise, valuation_method
         FROM stock_items WHERE is_active = 1`
      )
      .all() as ItemSeedMeta[]);

  const byItem = new Map<string, MovementTraceRow[]>();
  for (const mov of fetchMovementsUpTo(db, asOfDate)) {
    const arr = byItem.get(mov.item_id);
    if (arr) arr.push(mov);
    else byItem.set(mov.item_id, [mov]);
  }

  const results = new Map<string, ItemValuationResult>();
  for (const it of itemRows) {
    const method = resolveEffectiveValuationMethod(it.valuation_method, companyDefault);
    results.set(it.id, evaluateValuationByMethod(method, it, byItem.get(it.id) || []));
  }
  return results;
}

export function recalculateCogsAndValuation(
  db: SqliteDatabase,
  itemId: string,
  fromDate: string
): { updatedOutMovementsCount: number; newCogsPaise: number } {
  const item = getItemSeed(db, itemId);
  const companyDefault = getCompanyDefaultValuationMethod(db);
  const method = resolveEffectiveValuationMethod(item?.valuation_method, companyDefault);
  const movements = fetchMovementsUpTo(db, '2099-12-31', itemId);
  const cogsByOutId = new Map<string, { costRatePaise: number; cogsPaise: number }>();

  const evalRes = evaluateValuationByMethod(method, item, movements, cogsByOutId);

  const cols = db.prepare('PRAGMA table_info(stock_movements)').all() as Array<{ name: string }>;
  const hasCogsColumns = cols.some((c) => c.name === 'cogs_paise') && cols.some((c) => c.name === 'cost_rate_paise');

  let updatedCount = 0;
  const updateCogsStmt = hasCogsColumns
    ? db.prepare('UPDATE stock_movements SET cost_rate_paise = ?, cogs_paise = ? WHERE id = ?')
    : null;

  const tx = db.transaction(() => {
    for (const m of movements) {
      if (m.movement_type !== 'OUT' || m.eff_date < fromDate) continue;
      const calc = cogsByOutId.get(m.id);
      if (!calc) continue;
      // Preserve customer selling price (rate_paise, amount_paise, total_paise); only refresh COGS fields.
      if (updateCogsStmt) {
        updateCogsStmt.run(calc.costRatePaise, calc.cogsPaise, m.id);
      }
      updatedCount++;
    }
  });
  tx();

  return { updatedOutMovementsCount: updatedCount, newCogsPaise: evalRes.totalCogsPaise };
}

export function getTotalClosingStockValue(db: SqliteDatabase, asOfDate: string): number {
  let totalValue = 0;
  for (const res of computeAllItemValuations(db, asOfDate).values()) {
    totalValue += res.closingValuePaise;
  }
  return totalValue;
}
