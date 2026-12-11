/**
 * LekhaPro: Phase 9B — Godown-to-Godown & Branch Transfer Analysis Engine
 * Covers Stock Journal, Godown Transfer, Delivery Note, and Receipt Note movements.
 * Rule: Strictly <= 300 lines. Quantities in qty_milli, money in integer paise.
 */

import type { SqliteDatabase } from '../../db/types';

export interface StockTransferRow {
  voucherId: string;
  date: string;
  voucherType: string;
  voucherNumber: string;
  itemId: string;
  itemName: string;
  unitSymbol: string;
  fromGodown: string;
  toGodown: string;
  qtyMilli: number;
  valuePaise: number;
}

export interface StockTransferAnalysisResult {
  fromDate: string;
  toDate: string;
  rows: StockTransferRow[];
  totals: {
    transferCount: number;
    totalQtyMilli: number;
    totalValuePaise: number;
  };
}

export function generateTransferAnalysis(
  db: SqliteDatabase,
  params: { fromDate?: string; toDate?: string; godownId?: string; itemId?: string } = {}
): StockTransferAnalysisResult {
  const fromDate = params.fromDate || '1900-01-01';
  const toDate = params.toDate || '2999-12-31';
  const conds = [
    'v.is_cancelled = 0',
    'COALESCE(v.is_optional, 0) = 0',
    "v.voucher_type IN ('Stock Journal', 'Godown Transfer', 'Delivery Note', 'Receipt Note')",
    'COALESCE(sm.voucher_date, v.date) >= ?',
    'COALESCE(sm.voucher_date, v.date) <= ?'
  ];
  const args: any[] = [fromDate, toDate];
  if (params.godownId) { conds.push('sm.godown_id = ?'); args.push(params.godownId); }
  if (params.itemId) { conds.push('sm.item_id = ?'); args.push(params.itemId); }

  const raw = db.prepare(`
    SELECT v.id AS voucher_id, v.date, v.voucher_type, v.voucher_number,
           sm.item_id, sm.movement_type, sm.qty_milli, sm.amount_paise,
           COALESCE(si.name, '') AS item_name, COALESCE(u.symbol, 'NOS') AS unit_symbol,
           COALESCE(g.name, 'Main Location') AS godown_name
    FROM stock_movements sm
    INNER JOIN vouchers v ON v.id = sm.voucher_id
    LEFT JOIN stock_items si ON si.id = sm.item_id
    LEFT JOIN units u ON u.id = si.unit_id
    LEFT JOIN godowns g ON g.id = sm.godown_id
    WHERE ${conds.join(' AND ')}
    ORDER BY v.date DESC, v.voucher_number DESC, sm.voucher_entry_index ASC
  `).all(...args) as any[];

  const rows: StockTransferRow[] = [];
  let totalQtyMilli = 0;
  let totalValuePaise = 0;

  for (const r of raw) {
    const isOut = r.movement_type === 'OUT';
    const qty = Math.round(r.qty_milli || 0);
    const val = Math.round(r.amount_paise || 0);
    rows.push({
      voucherId: r.voucher_id,
      date: r.date,
      voucherType: r.voucher_type,
      voucherNumber: r.voucher_number,
      itemId: r.item_id,
      itemName: r.item_name,
      unitSymbol: r.unit_symbol,
      fromGodown: isOut ? r.godown_name : 'External / Branch',
      toGodown: isOut ? 'Destination / Branch' : r.godown_name,
      qtyMilli: qty,
      valuePaise: val
    });
    totalQtyMilli += qty;
    totalValuePaise += val;
  }

  return { fromDate, toDate, rows, totals: { transferCount: rows.length, totalQtyMilli, totalValuePaise } };
}
