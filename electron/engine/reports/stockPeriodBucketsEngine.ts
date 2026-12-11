/**
 * LekhaPro: Phase 8A — Stock Item Period Buckets Engine
 * Computes Daily to Yearly buckets for a Stock Item in integer thousandths (qty_milli)
 * and integer paise, rolling opening/closing forward and excluding cancelled/optional vouchers.
 * Rule: Strictly <= 300 lines.
 */

import type { SqliteDatabase } from '../../db/types';
import {
  assignDateToBucketKey,
  buildPeriodBuckets,
  type PeriodGranularity,
  type WeekStartDay
} from './periodBucketDates';
import { resolveSettingsPeriodContext } from './periodBucketsEngine';

export interface StockPeriodBucketRow {
  bucketKey: string;
  bucketLabel: string;
  fromDate: string;
  toDate: string;
  openingQtyMilli: number;
  openingValuePaise: number;
  inwardQtyMilli: number;
  inwardValuePaise: number;
  outwardQtyMilli: number;
  outwardValuePaise: number;
  closingQtyMilli: number;
  closingValuePaise: number;
}

export interface StockPeriodBucketsResult {
  itemId: string;
  itemName: string;
  unitSymbol: string;
  granularity: PeriodGranularity;
  weekStart: WeekStartDay;
  fromDate: string;
  toDate: string;
  openingQtyMilli: number;
  openingValuePaise: number;
  totalInwardQtyMilli: number;
  totalInwardValuePaise: number;
  totalOutwardQtyMilli: number;
  totalOutwardValuePaise: number;
  closingQtyMilli: number;
  closingValuePaise: number;
  buckets: StockPeriodBucketRow[];
}

export function generateStockItemPeriodBuckets(
  db: SqliteDatabase,
  params: {
    itemId: string;
    fromDate?: string;
    toDate?: string;
    granularity?: PeriodGranularity;
    weekStart?: WeekStartDay;
    godownId?: string;
  }
): StockPeriodBucketsResult {
  const granularity: PeriodGranularity = params.granularity || 'monthly';
  const ctx = resolveSettingsPeriodContext(db, params);

  const item = db
    .prepare(
      `SELECT si.id, si.name, si.opening_qty_milli, si.opening_value_paise, COALESCE(u.symbol, 'PCS') AS unit_symbol
       FROM stock_items si LEFT JOIN units u ON si.unit_id = u.id WHERE si.id = ?`
    )
    .get(params.itemId) as any;

  if (!item) {
    return {
      itemId: params.itemId,
      itemName: '',
      unitSymbol: 'PCS',
      granularity,
      weekStart: ctx.weekStart,
      fromDate: ctx.fromDate,
      toDate: ctx.toDate,
      openingQtyMilli: 0,
      openingValuePaise: 0,
      totalInwardQtyMilli: 0,
      totalInwardValuePaise: 0,
      totalOutwardQtyMilli: 0,
      totalOutwardValuePaise: 0,
      closingQtyMilli: 0,
      closingValuePaise: 0,
      buckets: []
    };
  }

  let openingQtyMilli = Math.round(item.opening_qty_milli || 0);
  let openingValuePaise = Math.round(item.opening_value_paise || 0);

  if (params.godownId) {
    const gRow = db
      .prepare('SELECT opening_qty_milli, opening_value_paise FROM item_godown_opening_balances WHERE item_id = ? AND godown_id = ?')
      .get(params.itemId, params.godownId) as any;
    openingQtyMilli = Math.round(gRow?.opening_qty_milli || 0);
    openingValuePaise = Math.round(gRow?.opening_value_paise || 0);
  }

  const baseWhere = `
    sm.item_id = ? AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
    AND COALESCE(v.voucher_type, '') NOT IN ('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')
    ${params.godownId ? 'AND sm.godown_id = ?' : ''}
  `;

  const priorRows = db
    .prepare(
      `SELECT sm.movement_type, SUM(sm.qty_milli) AS qty, SUM(sm.amount_paise) AS val
       FROM stock_movements sm JOIN vouchers v ON sm.voucher_id = v.id
       WHERE ${baseWhere} AND COALESCE(sm.voucher_date, v.date) < ?
       GROUP BY sm.movement_type`
    )
    .all(...(params.godownId ? [params.itemId, params.godownId, ctx.fromDate] : [params.itemId, ctx.fromDate])) as any[];

  for (const p of priorRows) {
    const q = Math.round(p.qty || 0);
    const val = Math.round(p.val || 0);
    if (p.movement_type === 'IN') {
      openingQtyMilli += q;
      openingValuePaise += val;
    } else if (p.movement_type === 'OUT') {
      openingQtyMilli -= q;
      openingValuePaise -= val;
    }
  }

  const periodRows = db
    .prepare(
      `SELECT COALESCE(sm.voucher_date, v.date) AS eff_date, sm.movement_type,
              SUM(sm.qty_milli) AS qty, SUM(sm.amount_paise) AS val
       FROM stock_movements sm JOIN vouchers v ON sm.voucher_id = v.id
       WHERE ${baseWhere} AND COALESCE(sm.voucher_date, v.date) >= ? AND COALESCE(sm.voucher_date, v.date) <= ?
       GROUP BY eff_date, sm.movement_type
       ORDER BY eff_date ASC`
    )
    .all(
      ...(params.godownId
        ? [params.itemId, params.godownId, ctx.fromDate, ctx.toDate]
        : [params.itemId, ctx.fromDate, ctx.toDate])
    ) as any[];

  const byKey = new Map<string, { inQ: number; inV: number; outQ: number; outV: number }>();
  let totalInwardQtyMilli = 0;
  let totalInwardValuePaise = 0;
  let totalOutwardQtyMilli = 0;
  let totalOutwardValuePaise = 0;

  for (const r of periodRows) {
    const key = assignDateToBucketKey(String(r.eff_date), granularity, ctx.weekStart);
    const cur = byKey.get(key) || { inQ: 0, inV: 0, outQ: 0, outV: 0 };
    const q = Math.round(r.qty || 0);
    const val = Math.round(r.val || 0);
    if (r.movement_type === 'IN') {
      cur.inQ += q;
      cur.inV += val;
      totalInwardQtyMilli += q;
      totalInwardValuePaise += val;
    } else if (r.movement_type === 'OUT') {
      cur.outQ += q;
      cur.outV += val;
      totalOutwardQtyMilli += q;
      totalOutwardValuePaise += val;
    }
    byKey.set(key, cur);
  }

  const defs = buildPeriodBuckets(ctx.fromDate, ctx.toDate, granularity, ctx.weekStart);
  let runQ = openingQtyMilli;
  let runV = openingValuePaise;
  const buckets: StockPeriodBucketRow[] = defs.map((d) => {
    const oQ = runQ;
    const oV = runV;
    const m = byKey.get(d.bucketKey) || { inQ: 0, inV: 0, outQ: 0, outV: 0 };
    runQ = oQ + m.inQ - m.outQ;
    runV = oV + m.inV - m.outV;
    return {
      bucketKey: d.bucketKey,
      bucketLabel: d.bucketLabel,
      fromDate: d.fromDate,
      toDate: d.toDate,
      openingQtyMilli: oQ,
      openingValuePaise: oV,
      inwardQtyMilli: m.inQ,
      inwardValuePaise: m.inV,
      outwardQtyMilli: m.outQ,
      outwardValuePaise: m.outV,
      closingQtyMilli: runQ,
      closingValuePaise: runV
    };
  });

  return {
    itemId: item.id,
    itemName: item.name,
    unitSymbol: item.unit_symbol || 'PCS',
    granularity,
    weekStart: ctx.weekStart,
    fromDate: ctx.fromDate,
    toDate: ctx.toDate,
    openingQtyMilli,
    openingValuePaise,
    totalInwardQtyMilli,
    totalInwardValuePaise,
    totalOutwardQtyMilli,
    totalOutwardValuePaise,
    closingQtyMilli: runQ,
    closingValuePaise: runV,
    buckets
  };
}
