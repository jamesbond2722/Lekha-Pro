/**
 * electron/engine/reports/movementAnalysisEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 3B Movement & Group Analysis Engine (Section 3.6 & Section 5 Item 12):
 *   - Supports Stock Group Analysis, Stock Category Analysis, Stock Item
 *     Analysis, Account Group Analysis (e.g. Sundry Creditors / Debtors),
 *     Ledger Analysis, and Godown Transfer Analysis.
 *   - Computes Inward (Purchase) & Outward (Sales) quantities in integer
 *     `qty_milli`, effective weighted-average rates in integer paise, and
 *     total values in integer paise.
 * ---------------------------------------------------------------------------
 */

import type { SqliteDatabase } from '../../db/types';

export type MovementAnalysisScope =
  | 'stock_group'
  | 'stock_category'
  | 'stock_item'
  | 'ledger_group'
  | 'ledger'
  | 'transfer';

export interface MovementAnalysisParams {
  scope: MovementAnalysisScope;
  fromDate?: string;
  toDate?: string;
  targetId?: string;
}

export interface MovementAnalysisRow {
  id: string;
  name: string;
  hsnCode: string;
  unitSymbol: string;
  inwardQtyMilli: number;
  inwardEffectiveRatePaise: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardEffectiveRatePaise: number;
  outwardValuePaise: number;
  netQtyMilli: number;
  netValuePaise: number;
}

export interface MovementAnalysisResult {
  scope: MovementAnalysisScope;
  fromDate: string;
  toDate: string;
  rows: MovementAnalysisRow[];
  totals: {
    inwardQtyMilli: number;
    inwardValuePaise: number;
    outwardQtyMilli: number;
    outwardValuePaise: number;
  };
}

export function computeEffectiveRatePaise(valuePaise: number, qtyMilli: number): number {
  if (!qtyMilli || qtyMilli <= 0) return 0;
  return Math.round((Math.abs(valuePaise) * 1000) / qtyMilli);
}

export function generateMovementAnalysis(
  db: SqliteDatabase,
  params: MovementAnalysisParams,
): MovementAnalysisResult {
  const fromDate = params.fromDate || '1900-01-01';
  const toDate = params.toDate || '2999-12-31';
  const scope = params.scope || 'stock_item';

  const filters: string[] = [
    'v.is_cancelled = 0',
    'v.is_optional = 0',
    'v.date >= ?',
    'v.date <= ?',
  ];
  const args: Array<string> = [fromDate, toDate];

  if (scope === 'transfer') {
    filters.push("v.voucher_type IN ('Stock Journal', 'Godown Transfer')");
  }
  if (scope === 'stock_group' && params.targetId) {
    filters.push('si.stock_group_id = ?');
    args.push(params.targetId);
  } else if (scope === 'stock_category' && params.targetId) {
    filters.push('si.category_id = ?');
    args.push(params.targetId);
  } else if (scope === 'stock_item' && params.targetId) {
    filters.push('si.id = ?');
    args.push(params.targetId);
  } else if (scope === 'ledger_group' && params.targetId) {
    filters.push(`EXISTS (
      SELECT 1 FROM voucher_entries ve
      JOIN ledgers l ON l.id = ve.ledger_id
      WHERE ve.voucher_id = v.id AND l.group_id = ?
    )`);
    args.push(params.targetId);
  } else if (scope === 'ledger' && params.targetId) {
    filters.push(`EXISTS (
      SELECT 1 FROM voucher_entries ve
      WHERE ve.voucher_id = v.id AND ve.ledger_id = ?
    )`);
    args.push(params.targetId);
  }

  const sql = `
    SELECT
      si.id AS id,
      si.name AS name,
      COALESCE(si.hsn_code, '') AS hsnCode,
      COALESCE(u.symbol, 'PCS') AS unitSymbol,
      COALESCE(SUM(CASE WHEN sm.direction = 'IN' THEN sm.qty_milli ELSE 0 END), 0) AS inwardQtyMilli,
      COALESCE(SUM(CASE WHEN sm.direction = 'IN' THEN COALESCE(sm.amount_paise, 0) ELSE 0 END), 0) AS inwardValuePaise,
      COALESCE(SUM(CASE WHEN sm.direction = 'OUT' THEN sm.qty_milli ELSE 0 END), 0) AS outwardQtyMilli,
      COALESCE(SUM(CASE WHEN sm.direction = 'OUT' THEN COALESCE(sm.amount_paise, 0) ELSE 0 END), 0) AS outwardValuePaise
    FROM stock_movements sm
    JOIN vouchers v ON v.id = sm.voucher_id
    JOIN stock_items si ON si.id = sm.stock_item_id
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE ${filters.join(' AND ')}
    GROUP BY si.id
    HAVING inwardQtyMilli > 0 OR outwardQtyMilli > 0
    ORDER BY si.name ASC
  `;

  const rawRows = db.prepare(sql).all(...args) as Array<{
    id: string;
    name: string;
    hsnCode: string;
    unitSymbol: string;
    inwardQtyMilli: number;
    inwardValuePaise: number;
    outwardQtyMilli: number;
    outwardValuePaise: number;
  }>;

  let totalInQty = 0;
  let totalInVal = 0;
  let totalOutQty = 0;
  let totalOutVal = 0;

  const rows: MovementAnalysisRow[] = rawRows.map((r) => {
    const inQty = Math.round(r.inwardQtyMilli || 0);
    const inVal = Math.round(r.inwardValuePaise || 0);
    const outQty = Math.round(r.outwardQtyMilli || 0);
    const outVal = Math.round(r.outwardValuePaise || 0);

    totalInQty += inQty;
    totalInVal += inVal;
    totalOutQty += outQty;
    totalOutVal += outVal;

    return {
      id: r.id,
      name: r.name,
      hsnCode: r.hsnCode,
      unitSymbol: r.unitSymbol,
      inwardQtyMilli: inQty,
      inwardEffectiveRatePaise: computeEffectiveRatePaise(inVal, inQty),
      inwardValuePaise: inVal,
      outwardQtyMilli: outQty,
      outwardEffectiveRatePaise: computeEffectiveRatePaise(outVal, outQty),
      outwardValuePaise: outVal,
      netQtyMilli: inQty - outQty,
      netValuePaise: outVal - inVal,
    };
  });

  return {
    scope,
    fromDate,
    toDate,
    rows,
    totals: {
      inwardQtyMilli: totalInQty,
      inwardValuePaise: totalInVal,
      outwardQtyMilli: totalOutQty,
      outwardValuePaise: totalOutVal,
    },
  };
}
