/**
 * LekhaPro: Inventory Management Reports (Ageing & Item Profitability + Detailed Re-exports)
 * Rule: Strictly < 300 lines. Zero float money (integer paise & qty_milli).
 */

import type { SqliteDatabase } from '../../db/types';
import { getCompanyDefaultValuationMethod } from './valuationEngine';
import { evaluateValuationByMethod, resolveEffectiveValuationMethod, type CogsMap } from './valuationMethods';

export {
  getGodownStockSummaryReport,
  getItemMovementRegister,
  getNegativeAndExpiryExceptions
} from './inventoryDetailReportsEngine';

const EXCLUDED_ORDERS = "('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')";

export interface StockAgeingRow {
  itemId: string;
  itemName: string;
  unitSymbol: string;
  totalQtyMilli: number;
  totalValuePaise: number;
  bucket0to30Milli: number;
  bucket0to30Paise: number;
  bucket31to60Milli: number;
  bucket31to60Paise: number;
  bucket61to90Milli: number;
  bucket61to90Paise: number;
  bucketOver90Milli: number;
  bucketOver90Paise: number;
}

function diffDays(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso);
  const b = Date.parse(toIso);
  if (Number.isNaN(a) || Number.isNaN(b)) return 999;
  return Math.max(0, Math.floor((b - a) / 86400000));
}

export function getStockAgeingReport(db: SqliteDatabase, asOfDate: string): StockAgeingRow[] {
  const items = db.prepare(`
    SELECT si.id, si.name, COALESCE(u.symbol, 'Pcs') AS unit_symbol,
           si.opening_qty_milli, si.opening_rate_paise, si.opening_value_paise,
           si.standard_purchase_rate_paise, si.valuation_method
    FROM stock_items si
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE si.is_active = 1
    ORDER BY si.name ASC
  `).all() as any[];

  const movements = db.prepare(`
    SELECT sm.id, sm.item_id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.amount_paise,
           COALESCE(sm.voucher_date, v.date) AS eff_date
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE COALESCE(sm.voucher_date, v.date) <= ?
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
      AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDERS}
    ORDER BY eff_date ASC, v.created_at ASC, sm.rowid ASC
  `).all(asOfDate) as any[];

  const byItem = new Map<string, any[]>();
  for (const m of movements) {
    const arr = byItem.get(m.item_id) || [];
    arr.push(m);
    byItem.set(m.item_id, arr);
  }

  const rows: StockAgeingRow[] = [];
  for (const it of items) {
    const fifo = evaluateValuationByMethod('FIFO', it, byItem.get(it.id) || []);
    if (fifo.closingQtyMilli <= 0) continue;

    const r: StockAgeingRow = {
      itemId: it.id,
      itemName: it.name,
      unitSymbol: it.unit_symbol,
      totalQtyMilli: fifo.closingQtyMilli,
      totalValuePaise: fifo.closingValuePaise,
      bucket0to30Milli: 0, bucket0to30Paise: 0,
      bucket31to60Milli: 0, bucket31to60Paise: 0,
      bucket61to90Milli: 0, bucket61to90Paise: 0,
      bucketOver90Milli: 0, bucketOver90Paise: 0
    };

    for (const lot of fifo.remainingLots || []) {
      const val = Math.round((lot.qtyRemainingMilli * lot.ratePaise) / 1000);
      const age = lot.date === '1970-01-01' ? 120 : diffDays(lot.date, asOfDate);
      if (age <= 30) {
        r.bucket0to30Milli += lot.qtyRemainingMilli; r.bucket0to30Paise += val;
      } else if (age <= 60) {
        r.bucket31to60Milli += lot.qtyRemainingMilli; r.bucket31to60Paise += val;
      } else if (age <= 90) {
        r.bucket61to90Milli += lot.qtyRemainingMilli; r.bucket61to90Paise += val;
      } else {
        r.bucketOver90Milli += lot.qtyRemainingMilli; r.bucketOver90Paise += val;
      }
    }
    rows.push(r);
  }
  return rows;
}

export interface ItemProfitabilityRow {
  itemId: string;
  itemName: string;
  unitSymbol: string;
  valuationMethod: string;
  soldQtyMilli: number;
  salesRevenuePaise: number;
  cogsPaise: number;
  grossProfitPaise: number;
  marginPercent: number;
}

export function getItemProfitabilityReport(
  db: SqliteDatabase,
  options?: { fromDate?: string; toDate?: string }
): ItemProfitabilityRow[] {
  const fromDate = options?.fromDate || '1900-01-01';
  const toDate = options?.toDate || '2099-12-31';
  const companyDefault = getCompanyDefaultValuationMethod(db);

  const items = db.prepare(`
    SELECT si.id, si.name, COALESCE(u.symbol, 'Pcs') AS unit_symbol,
           si.opening_qty_milli, si.opening_rate_paise, si.opening_value_paise,
           si.standard_purchase_rate_paise, si.valuation_method
    FROM stock_items si
    LEFT JOIN units u ON u.id = si.unit_id
    WHERE si.is_active = 1
    ORDER BY si.name ASC
  `).all() as any[];

  const movements = db.prepare(`
    SELECT sm.id, sm.item_id, sm.movement_type, sm.qty_milli, sm.rate_paise, sm.amount_paise,
           COALESCE(sm.voucher_date, v.date) AS eff_date, v.voucher_type
    FROM stock_movements sm
    JOIN vouchers v ON sm.voucher_id = v.id
    WHERE COALESCE(sm.voucher_date, v.date) <= ?
      AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
      AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDERS}
    ORDER BY eff_date ASC, v.created_at ASC, sm.rowid ASC
  `).all(toDate) as any[];

  const byItem = new Map<string, any[]>();
  for (const m of movements) {
    const arr = byItem.get(m.item_id) || [];
    arr.push(m);
    byItem.set(m.item_id, arr);
  }

  const out: ItemProfitabilityRow[] = [];
  for (const it of items) {
    const trace = byItem.get(it.id) || [];
    const method = resolveEffectiveValuationMethod(it.valuation_method, companyDefault);
    const cogsMap: CogsMap = new Map();
    evaluateValuationByMethod(method, it, trace, cogsMap);

    let soldQtyMilli = 0;
    let salesRevenuePaise = 0;
    let cogsPaise = 0;
    for (const m of trace) {
      if (m.eff_date < fromDate || m.eff_date > toDate) continue;
      if (m.movement_type === 'OUT' && ['Sales', 'Delivery Note', 'POS'].includes(m.voucher_type)) {
        soldQtyMilli += m.qty_milli || 0;
        salesRevenuePaise += m.amount_paise || 0;
        cogsPaise += cogsMap.get(m.id)?.cogsPaise ?? 0;
      } else if (m.movement_type === 'IN' && ['Credit Note', 'Sales Return'].includes(m.voucher_type)) {
        soldQtyMilli -= m.qty_milli || 0;
        salesRevenuePaise -= m.amount_paise || 0;
      }
    }
    if (soldQtyMilli === 0 && salesRevenuePaise === 0) continue;

    const grossProfitPaise = salesRevenuePaise - cogsPaise;
    const marginPercent = salesRevenuePaise > 0
      ? Number(((grossProfitPaise * 100) / salesRevenuePaise).toFixed(2))
      : 0;

    out.push({
      itemId: it.id,
      itemName: it.name,
      unitSymbol: it.unit_symbol,
      valuationMethod: method,
      soldQtyMilli,
      salesRevenuePaise,
      cogsPaise,
      grossProfitPaise,
      marginPercent
    });
  }
  return out;
}
