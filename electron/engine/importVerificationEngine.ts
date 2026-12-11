import type { SqliteDatabase } from '../db/types';
import { generateTrialBalanceReport } from './reports/trialBalanceReport';

export interface ImportVerificationResult {
  openingDiffPaise: number;
  negativeOpeningLedgerCount: number;
  tbClosingDiffPaise: number;
  itemOpeningValuePaise: number;
  ledgerStockInHandPaise: number;
  stockValueMatched: boolean;
  negativeStockCount: number;
  worstNegativeItems: Array<{ id: string; name: string; closingQtyMilli: number; unitSymbol: string }>;
  suspenseLedgerCount: number;
}

export function verifyImportedBooks(db: SqliteDatabase): ImportVerificationResult {
  const settings = db
    .prepare('SELECT financial_year_start, financial_year_end FROM settings LIMIT 1')
    .get() as { financial_year_start?: string; financial_year_end?: string } | undefined;

  const fromDate = settings?.financial_year_start || '2025-04-01';
  const toDate = settings?.financial_year_end || '2026-03-31';

  const ledgers = db
    .prepare(
      `SELECT l.id, l.name, l.opening_balance_paise, l.opening_balance_type, g.name AS group_name
       FROM ledgers l LEFT JOIN account_groups g ON l.group_id = g.id WHERE l.is_active = 1`
    )
    .all() as Array<{
    id: string;
    name: string;
    opening_balance_paise: number;
    opening_balance_type: string;
    group_name?: string | null;
  }>;

  let totalDr = 0;
  let totalCr = 0;
  let negativeOpeningLedgerCount = 0;
  let ledgerStockInHandPaise = 0;
  let hasStockLedger = false;
  let suspenseLedgerCount = 0;

  for (const l of ledgers) {
    const raw = l.opening_balance_paise || 0;
    if (raw < 0) negativeOpeningLedgerCount += 1;
    if (raw > 0) {
      if (l.opening_balance_type === 'Cr') totalCr += raw;
      else totalDr += raw;
    }
    if (/stock[-\s]*in[-\s]*hand/i.test(l.name)) {
      hasStockLedger = true;
      ledgerStockInHandPaise += l.opening_balance_type === 'Cr' ? -raw : raw;
    }
    if (/suspense/i.test(l.name) || /suspense/i.test(l.group_name || '')) {
      suspenseLedgerCount += 1;
    }
  }

  const items = db
    .prepare(
      `SELECT s.id, s.name, COALESCE(u.symbol, 'PCS') AS unit_symbol, s.opening_qty_milli, s.opening_value_paise,
              COALESCE((
                SELECT SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END)
                FROM stock_movements sm
                JOIN vouchers v ON v.id = sm.voucher_id
                WHERE sm.item_id = s.id AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
              ), 0) AS net_mv_milli
       FROM stock_items s LEFT JOIN units u ON u.id = s.unit_id WHERE s.is_active = 1`
    )
    .all() as Array<{
    id: string;
    name: string;
    unit_symbol: string;
    opening_qty_milli: number;
    opening_value_paise: number;
    net_mv_milli: number;
  }>;

  let itemOpeningValuePaise = 0;
  const negativeItems: Array<{ id: string; name: string; closingQtyMilli: number; unitSymbol: string }> = [];
  for (const it of items) {
    itemOpeningValuePaise += it.opening_value_paise || 0;
    const closing = (it.opening_qty_milli || 0) + (it.net_mv_milli || 0);
    if (closing < 0) {
      negativeItems.push({
        id: it.id,
        name: it.name,
        closingQtyMilli: closing,
        unitSymbol: it.unit_symbol || 'PCS'
      });
    }
  }
  negativeItems.sort((a, b) => a.closingQtyMilli - b.closingQtyMilli);

  const ledgerDiff = totalDr - totalCr;
  const openingDiffPaise = !hasStockLedger && itemOpeningValuePaise > 0 ? ledgerDiff + itemOpeningValuePaise : ledgerDiff;

  const tb = generateTrialBalanceReport(db, { fromDate, toDate });
  const tbClosingDiffPaise = (tb.totalClosingDrPaise || 0) - (tb.totalClosingCrPaise || 0);

  const stockValueMatched =
    itemOpeningValuePaise === ledgerStockInHandPaise ||
    itemOpeningValuePaise === 0 ||
    ledgerStockInHandPaise === 0;

  return {
    openingDiffPaise,
    negativeOpeningLedgerCount,
    tbClosingDiffPaise,
    itemOpeningValuePaise,
    ledgerStockInHandPaise,
    stockValueMatched,
    negativeStockCount: negativeItems.length,
    worstNegativeItems: negativeItems.slice(0, 5),
    suspenseLedgerCount
  };
}
