/**
 * LekhaPro: Phase 9B — Stock Movement Analysis & Godown/Branch Transfer Analysis Engine
 * Modes: `group` | `category` | `item` | `ledger` | `transfer`
 * Rules:
 *  - Quantities in integer `qty_milli` (thousandths), money in integer paise.
 *  - Excludes cancelled, optional, and non-stock order vouchers.
 *  - Handles back-dated entries, free quantity, alternate units, batches, godowns, and flags negative stock.
 *  - Totals tie directly to `generateStockSummaryReport` closing quantity & value.
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
export { generateTransferAnalysis, type StockTransferRow, type StockTransferAnalysisResult } from './stockTransferAnalysisEngine';

export type StockMovementGroupBy = 'group' | 'category' | 'item' | 'ledger';

export interface StockMovementAnalysisParams {
  groupBy?: StockMovementGroupBy;
  fromDate?: string;
  toDate?: string;
  godownId?: string;
  stockGroupId?: string;
  categoryId?: string;
  itemId?: string;
  voucherType?: string;
  useAlternateUnit?: boolean;
}

export interface StockMovementAnalysisRow {
  id: string;
  name: string;
  unitSymbol: string;
  itemCount: number;
  openingQtyMilli: number;
  openingValuePaise: number;
  inwardQtyMilli: number;
  inwardFreeQtyMilli: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardFreeQtyMilli: number;
  outwardValuePaise: number;
  closingQtyMilli: number;
  closingValuePaise: number;
  isNegativeStock: boolean;
}

export interface StockMovementAnalysisResult {
  groupBy: StockMovementGroupBy;
  fromDate: string;
  toDate: string;
  rows: StockMovementAnalysisRow[];
  negativeStockCount: number;
  totals: {
    openingQtyMilli: number;
    openingValuePaise: number;
    inwardQtyMilli: number;
    inwardValuePaise: number;
    outwardQtyMilli: number;
    outwardValuePaise: number;
    closingQtyMilli: number;
    closingValuePaise: number;
  };
}

const EXCLUDED_ORDER_TYPES = "('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')";

export function generateStockMovementAnalysis(
  db: SqliteDatabase,
  params: StockMovementAnalysisParams = {}
): StockMovementAnalysisResult {
  const groupBy: StockMovementGroupBy = params.groupBy || 'group';
  const fromDate = params.fromDate || '1900-01-01';
  const toDate = params.toDate || '2999-12-31';

  const itemWhere: string[] = ['si.is_active = 1'];
  const itemArgs: any[] = [];
  if (params.stockGroupId) { itemWhere.push('si.stock_group_id = ?'); itemArgs.push(params.stockGroupId); }
  if (params.categoryId) { itemWhere.push('si.category_id = ?'); itemArgs.push(params.categoryId); }
  if (params.itemId) { itemWhere.push('si.id = ?'); itemArgs.push(params.itemId); }

  const items = db.prepare(`
    SELECT si.id, si.name, si.stock_group_id, si.category_id,
           si.opening_qty_milli, si.opening_value_paise, si.opening_rate_paise,
           COALESCE(si.alternate_unit_conversion_factor, 0) AS alt_conv,
           COALESCE(sg.name, 'Primary') AS group_name,
           COALESCE(sc.name, 'Uncategorised') AS category_name,
           COALESCE(u.symbol, 'NOS') AS unit_symbol,
           COALESCE(au.symbol, '') AS alt_unit_symbol
    FROM stock_items si
    LEFT JOIN stock_groups sg ON sg.id = si.stock_group_id
    LEFT JOIN stock_categories sc ON sc.id = si.category_id
    LEFT JOIN units u ON u.id = si.unit_id
    LEFT JOIN units au ON au.id = si.alternate_unit_id
    WHERE ${itemWhere.join(' AND ')}
    ORDER BY si.name ASC
  `).all(...itemArgs) as any[];

  if (items.length === 0) {
    return {
      groupBy, fromDate, toDate, rows: [], negativeStockCount: 0,
      totals: { openingQtyMilli: 0, openingValuePaise: 0, inwardQtyMilli: 0, inwardValuePaise: 0, outwardQtyMilli: 0, outwardValuePaise: 0, closingQtyMilli: 0, closingValuePaise: 0 }
    };
  }

  const queryAgg = (dateClause: string, dateArgs: any[], byLedger: boolean) => {
    const conds = [
      'v.is_cancelled = 0',
      'COALESCE(v.is_optional, 0) = 0',
      `COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDER_TYPES}`,
      dateClause
    ];
    const args: any[] = [...dateArgs];
    if (params.godownId) { conds.push('sm.godown_id = ?'); args.push(params.godownId); }
    if (params.voucherType) { conds.push('v.voucher_type = ?'); args.push(params.voucherType); }
    if (params.itemId) { conds.push('sm.item_id = ?'); args.push(params.itemId); }

    const ledgerSelect = byLedger ? ", COALESCE(v.party_ledger_id, 'unassigned') AS party_id, COALESCE(pl.name, 'Cash / Internal') AS party_name" : '';
    const ledgerJoin = byLedger ? 'LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id' : '';
    const groupCols = byLedger ? 'sm.item_id, v.party_ledger_id, sm.movement_type' : 'sm.item_id, sm.movement_type';

    return db.prepare(`
      SELECT sm.item_id, sm.movement_type,
             SUM(sm.qty_milli) AS qty_milli,
             SUM(COALESCE(sm.free_qty_milli, 0)) AS free_qty_milli,
             SUM(sm.amount_paise) AS amount_paise
             ${ledgerSelect}
      FROM stock_movements sm
      INNER JOIN vouchers v ON v.id = sm.voucher_id
      ${ledgerJoin}
      WHERE ${conds.join(' AND ')}
      GROUP BY ${groupCols}
    `).all(...args) as any[];
  };

  const priorRows = fromDate > '1900-01-01' ? queryAgg('COALESCE(sm.voucher_date, v.date) < ?', [fromDate], false) : [];
  const periodRows = queryAgg('COALESCE(sm.voucher_date, v.date) >= ? AND COALESCE(sm.voucher_date, v.date) <= ?', [fromDate, toDate], groupBy === 'ledger');

  const priorMap = new Map<string, { inQty: number; inVal: number; outQty: number; outVal: number }>();
  for (const r of priorRows) {
    const cur = priorMap.get(r.item_id) || { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
    if (r.movement_type === 'IN') { cur.inQty += Math.round(r.qty_milli || 0); cur.inVal += Math.round(r.amount_paise || 0); }
    else { cur.outQty += Math.round(r.qty_milli || 0); cur.outVal += Math.round(r.amount_paise || 0); }
    priorMap.set(r.item_id, cur);
  }

  const bucketMap = new Map<string, StockMovementAnalysisRow>();
  const addToBucket = (id: string, name: string, unit: string, delta: Partial<StockMovementAnalysisRow>) => {
    let row = bucketMap.get(id);
    if (!row) {
      row = {
        id, name, unitSymbol: unit, itemCount: 0,
        openingQtyMilli: 0, openingValuePaise: 0,
        inwardQtyMilli: 0, inwardFreeQtyMilli: 0, inwardValuePaise: 0,
        outwardQtyMilli: 0, outwardFreeQtyMilli: 0, outwardValuePaise: 0,
        closingQtyMilli: 0, closingValuePaise: 0, isNegativeStock: false
      };
      bucketMap.set(id, row);
    }
    row.itemCount += delta.itemCount || 0;
    row.openingQtyMilli += delta.openingQtyMilli || 0;
    row.openingValuePaise += delta.openingValuePaise || 0;
    row.inwardQtyMilli += delta.inwardQtyMilli || 0;
    row.inwardFreeQtyMilli += delta.inwardFreeQtyMilli || 0;
    row.inwardValuePaise += delta.inwardValuePaise || 0;
    row.outwardQtyMilli += delta.outwardQtyMilli || 0;
    row.outwardFreeQtyMilli += delta.outwardFreeQtyMilli || 0;
    row.outwardValuePaise += delta.outwardValuePaise || 0;
    row.closingQtyMilli += delta.closingQtyMilli || 0;
    row.closingValuePaise += delta.closingValuePaise || 0;
  };

  const itemById = new Map<string, any>();
  for (const it of items) itemById.set(it.id, it);

  if (groupBy === 'ledger') {
    for (const r of periodRows) {
      const it = itemById.get(r.item_id);
      if (!it) continue;
      const useAlt = Boolean(params.useAlternateUnit) && Number(it.alt_conv) > 0 && Boolean(it.alt_unit_symbol);
      const conv = useAlt ? Number(it.alt_conv) : 1;
      const q = conv > 1 ? Math.round((r.qty_milli || 0) / conv) : Math.round(r.qty_milli || 0);
      const fq = conv > 1 ? Math.round((r.free_qty_milli || 0) / conv) : Math.round(r.free_qty_milli || 0);
      const val = Math.round(r.amount_paise || 0);
      const isIn = r.movement_type === 'IN';
      addToBucket(String(r.party_id), String(r.party_name), useAlt ? it.alt_unit_symbol : it.unit_symbol, {
        itemCount: 1,
        inwardQtyMilli: isIn ? q : 0, inwardFreeQtyMilli: isIn ? fq : 0, inwardValuePaise: isIn ? val : 0,
        outwardQtyMilli: isIn ? 0 : q, outwardFreeQtyMilli: isIn ? 0 : fq, outwardValuePaise: isIn ? 0 : val,
        closingQtyMilli: isIn ? q : -q, closingValuePaise: isIn ? val : -val
      });
    }
  } else {
    const periodMap = new Map<string, { inQty: number; inFree: number; inVal: number; outQty: number; outFree: number; outVal: number }>();
    for (const r of periodRows) {
      const cur = periodMap.get(r.item_id) || { inQty: 0, inFree: 0, inVal: 0, outQty: 0, outFree: 0, outVal: 0 };
      if (r.movement_type === 'IN') {
        cur.inQty += Math.round(r.qty_milli || 0);
        cur.inFree += Math.round(r.free_qty_milli || 0);
        cur.inVal += Math.round(r.amount_paise || 0);
      } else {
        cur.outQty += Math.round(r.qty_milli || 0);
        cur.outFree += Math.round(r.free_qty_milli || 0);
        cur.outVal += Math.round(r.amount_paise || 0);
      }
      periodMap.set(r.item_id, cur);
    }

    for (const it of items) {
      const useAlt = Boolean(params.useAlternateUnit) && Number(it.alt_conv) > 0 && Boolean(it.alt_unit_symbol);
      const conv = useAlt ? Number(it.alt_conv) : 1;
      const scaleQ = (m: number) => (conv > 1 ? Math.round(m / conv) : Math.round(m));

      const pr = priorMap.get(it.id) || { inQty: 0, inVal: 0, outQty: 0, outVal: 0 };
      const pe = periodMap.get(it.id) || { inQty: 0, inFree: 0, inVal: 0, outQty: 0, outFree: 0, outVal: 0 };

      const baseOpenQty = Math.round(it.opening_qty_milli || 0);
      const baseOpenVal = Math.round(it.opening_value_paise || 0);
      const openQtyBase = baseOpenQty + pr.inQty - pr.outQty;
      const openVal = baseOpenVal + pr.inVal - pr.outVal;
      const closeQtyBase = openQtyBase + pe.inQty - pe.outQty;

      // Weighted average valuation for closing value
      const availQty = Math.max(0, openQtyBase) + pe.inQty;
      const availVal = Math.max(0, openVal) + pe.inVal;
      const avgRatePaise = availQty > 0 ? Math.round((availVal * 1000) / availQty) : Math.round(it.opening_rate_paise || 0);
      const closeVal = closeQtyBase > 0 ? Math.round((closeQtyBase * avgRatePaise) / 1000) : 0;

      const keyId = groupBy === 'group' ? String(it.stock_group_id || 'primary') : groupBy === 'category' ? String(it.category_id || 'uncategorised') : it.id;
      const keyName = groupBy === 'group' ? it.group_name : groupBy === 'category' ? it.category_name : it.name;
      const unitLabel = groupBy === 'item' ? (useAlt ? it.alt_unit_symbol : it.unit_symbol) : '';

      addToBucket(keyId, keyName, unitLabel, {
        itemCount: 1,
        openingQtyMilli: scaleQ(openQtyBase), openingValuePaise: openVal,
        inwardQtyMilli: scaleQ(pe.inQty), inwardFreeQtyMilli: scaleQ(pe.inFree), inwardValuePaise: pe.inVal,
        outwardQtyMilli: scaleQ(pe.outQty), outwardFreeQtyMilli: scaleQ(pe.outFree), outwardValuePaise: pe.outVal,
        closingQtyMilli: scaleQ(closeQtyBase), closingValuePaise: closeVal
      });
    }
  }

  const rows = Array.from(bucketMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  let negativeStockCount = 0;
  const totals = { openingQtyMilli: 0, openingValuePaise: 0, inwardQtyMilli: 0, inwardValuePaise: 0, outwardQtyMilli: 0, outwardValuePaise: 0, closingQtyMilli: 0, closingValuePaise: 0 };

  for (const r of rows) {
    r.isNegativeStock = r.closingQtyMilli < 0;
    if (r.isNegativeStock) negativeStockCount++;
    totals.openingQtyMilli += r.openingQtyMilli;
    totals.openingValuePaise += r.openingValuePaise;
    totals.inwardQtyMilli += r.inwardQtyMilli;
    totals.inwardValuePaise += r.inwardValuePaise;
    totals.outwardQtyMilli += r.outwardQtyMilli;
    totals.outwardValuePaise += r.outwardValuePaise;
    totals.closingQtyMilli += r.closingQtyMilli;
    totals.closingValuePaise += r.closingValuePaise;
  }

  return { groupBy, fromDate, toDate, rows, negativeStockCount, totals };
}

