/**
 * LekhaPro: Financial Year End Closing Engine
 * Rule 1.1: Integer paise and integer milli.
 * Rule 1.2: Strictly < 300 lines.
 * Rule 1.3: Single SQLite transaction; edit log commits in same transaction.
 */

import type { SqliteDatabase } from '../db/types';
import { withAudit } from './audit/withAudit';
import { generateProfitAndLossReport } from './reports/pnlReport';
import { computeAllItemValuations } from './inventory/valuationEngine';
export {
  performYearEndPreCheck,
  type PreCheckItem,
  type YearEndCheckResult
} from './yearEndPreChecks';

export interface CloseYearParams {
  currentFyId: string;
  nextFyId: string;
  nextFyLabel: string;
  nextFyStartDate: string;
  nextFyEndDate: string;
  capitalLedgerId?: string;
  userId?: string;
  reason?: string;
}

const EXCLUDED_ORDER_TYPES = "('Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice')";

export function executeYearEndClosing(db: SqliteDatabase, params: CloseYearParams): { success: boolean; nextFyId: string } {
  const currentFy = db.prepare('SELECT * FROM financial_years WHERE id = ?').get(params.currentFyId) as any;
  if (!currentFy) {
    throw new Error(`Financial year "${params.currentFyId}" not found.`);
  }
  if (currentFy.status === 'closed') {
    throw new Error(`Financial year "${currentFy.label}" is already closed.`);
  }

  return withAudit({
    db,
    entityType: 'financial_year',
    entityId: params.currentFyId,
    action: 'LOCK',
    loadBefore: () => currentFy,
    operation: () => {
      // 1. True Trading + P&L net profit including Opening Stock & Costing-Method Closing Stock
      const pnl = generateProfitAndLossReport(db, {
        fromDate: currentFy.start_date,
        toDate: currentFy.end_date
      });
      const netProfitPaise = pnl.netProfitPaise;

      // 2. Insert next FY
      db.prepare(`
        INSERT INTO financial_years (id, label, start_date, end_date, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'open', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).run(params.nextFyId, params.nextFyLabel, params.nextFyStartDate, params.nextFyEndDate);

      // 3. Resolve target Capital/Reserves ledger for profit allocation
      let targetCapitalId = params.capitalLedgerId;
      if (!targetCapitalId) {
        const defaultCap = db
          .prepare(
            `SELECT l.id FROM ledgers l
             JOIN account_groups g ON l.group_id = g.id
             WHERE LOWER(g.name) LIKE '%capital%' OR LOWER(g.name) LIKE '%reserves%'
             ORDER BY CASE WHEN LOWER(g.name) LIKE '%capital%' THEN 0 ELSE 1 END
             LIMIT 1`
          )
          .get() as { id: string } | undefined;
        targetCapitalId = defaultCap?.id;
      }

      // 4. Carry forward Balance Sheet closing balances (use ledger_fy_opening for Year 2+!)
      const fyOpeningRows = db
        .prepare('SELECT ledger_id, amount_paise, dr_cr FROM ledger_fy_opening WHERE fy_id = ?')
        .all(params.currentFyId) as Array<{ ledger_id: string; amount_paise: number; dr_cr: string }>;
      const fyOpeningMap = new Map(fyOpeningRows.map((r) => [r.ledger_id, r]));

      const bsLedgers = db
        .prepare(
          `SELECT l.id, l.name, g.nature, l.opening_balance_paise, l.opening_balance_type,
             COALESCE(SUM(CASE WHEN v.id IS NOT NULL AND ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END), 0) as dr_total,
             COALESCE(SUM(CASE WHEN v.id IS NOT NULL AND ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END), 0) as cr_total
           FROM ledgers l
           JOIN account_groups g ON l.group_id = g.id
           LEFT JOIN voucher_entries ve ON l.id = ve.ledger_id
           LEFT JOIN vouchers v ON ve.voucher_id = v.id
             AND v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
             AND v.date >= ? AND v.date <= ?
           WHERE g.nature IN ('Asset', 'Liability')
           GROUP BY l.id`
        )
        .all(currentFy.start_date, currentFy.end_date) as any[];

      const insertFyOpeningStmt = db.prepare(`
        INSERT OR REPLACE INTO ledger_fy_opening (ledger_id, fy_id, amount_paise, dr_cr, created_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      for (const ledger of bsLedgers) {
        const fyOpen = fyOpeningMap.get(ledger.id);
        const initNet = fyOpen
          ? fyOpen.dr_cr === 'Dr'
            ? fyOpen.amount_paise
            : -fyOpen.amount_paise
          : ledger.opening_balance_type === 'Dr'
            ? ledger.opening_balance_paise
            : -ledger.opening_balance_paise;
        const movementNet = ledger.dr_total - ledger.cr_total;
        let finalNet = initNet + movementNet;

        if (targetCapitalId && ledger.id === targetCapitalId) {
          finalNet -= netProfitPaise; // Credit profit into Capital / Reserves
        }

        const drCr = finalNet >= 0 ? 'Dr' : 'Cr';
        insertFyOpeningStmt.run(ledger.id, params.nextFyId, Math.abs(finalNet), drCr);
      }

      // 5. Carry forward Closing Stock per item & per godown using active valuation method
      const stockItems = db
        .prepare('SELECT id, opening_qty_milli, opening_rate_paise, standard_purchase_rate_paise, opening_value_paise, valuation_method FROM stock_items WHERE is_active = 1')
        .all() as any[];
      const valuations = computeAllItemValuations(db, currentFy.end_date, stockItems);
      const defaultGodown = (db.prepare('SELECT id FROM godowns ORDER BY is_default DESC LIMIT 1').get() as { id: string })?.id || 'godown_main';

      const prevStockOpenRows = db
        .prepare('SELECT item_id, godown_id, qty_milli FROM stock_fy_opening WHERE fy_id = ?')
        .all(params.currentFyId) as Array<{ item_id: string; godown_id: string; qty_milli: number }>;
      const hasPrevFyStock = prevStockOpenRows.length > 0;
      const godownBaseMap = new Map<string, number>();

      if (hasPrevFyStock) {
        for (const row of prevStockOpenRows) {
          godownBaseMap.set(`${row.item_id}::${row.godown_id}`, row.qty_milli || 0);
        }
      } else {
        const itemGodowns = db.prepare('SELECT item_id, godown_id, opening_qty_milli FROM item_godown_opening_balances').all() as any[];
        const allocByItem = new Map<string, number>();
        for (const r of itemGodowns) {
          godownBaseMap.set(`${r.item_id}::${r.godown_id}`, r.opening_qty_milli || 0);
          allocByItem.set(r.item_id, (allocByItem.get(r.item_id) || 0) + (r.opening_qty_milli || 0));
        }
        for (const it of stockItems) {
          const unalloc = (it.opening_qty_milli || 0) - (allocByItem.get(it.id) || 0);
          if (unalloc !== 0) {
            godownBaseMap.set(`${it.id}::${defaultGodown}`, (godownBaseMap.get(`${it.id}::${defaultGodown}`) || 0) + unalloc);
          }
        }
      }

      const movRows = db
        .prepare(
          `SELECT sm.item_id, COALESCE(sm.godown_id, ?) AS godown_id,
                  SUM(CASE WHEN sm.movement_type = 'IN' THEN sm.qty_milli ELSE -sm.qty_milli END) AS net_milli
           FROM stock_movements sm
           JOIN vouchers v ON sm.voucher_id = v.id
           WHERE v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0
             AND COALESCE(v.voucher_type, '') NOT IN ${EXCLUDED_ORDER_TYPES}
             AND ${hasPrevFyStock ? 'v.date >= ? AND v.date <= ?' : 'v.date <= ?'}
           GROUP BY sm.item_id, COALESCE(sm.godown_id, ?)`
        )
        .all(...(hasPrevFyStock ? [defaultGodown, currentFy.start_date, currentFy.end_date, defaultGodown] : [defaultGodown, currentFy.end_date, defaultGodown])) as any[];

      for (const m of movRows) {
        const key = `${m.item_id}::${m.godown_id}`;
        godownBaseMap.set(key, (godownBaseMap.get(key) || 0) + (m.net_milli || 0));
      }

      const insertStockOpeningStmt = db.prepare(`
        INSERT OR REPLACE INTO stock_fy_opening (item_id, godown_id, fy_id, qty_milli, value_paise, created_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      const perItemGodownKeys = new Map<string, Array<{ godownId: string; qtyMilli: number }>>();
      for (const [k, qty] of godownBaseMap.entries()) {
        const [itemId, godownId] = k.split('::');
        const list = perItemGodownKeys.get(itemId) || [];
        list.push({ godownId, qtyMilli: qty });
        perItemGodownKeys.set(itemId, list);
      }

      for (const it of stockItems) {
        const val = valuations.get(it.id);
        const unitRate = val ? val.effectiveUnitRatePaise : (it.standard_purchase_rate_paise || it.opening_rate_paise || 0);
        const rows = perItemGodownKeys.get(it.id);
        if (!rows || rows.length === 0) {
          insertStockOpeningStmt.run(it.id, defaultGodown, params.nextFyId, val?.closingQtyMilli || 0, val?.closingValuePaise || 0);
        } else {
          for (const g of rows) {
            const gVal = val?.valuationMethod === 'AT_ZERO_COST' || g.qtyMilli <= 0 ? 0 : Math.round((g.qtyMilli * unitRate) / 1000);
            insertStockOpeningStmt.run(it.id, g.godownId, params.nextFyId, g.qtyMilli, gVal);
          }
        }
      }

      // 6. Mark current financial year closed
      db.prepare(`
        UPDATE financial_years
        SET status = 'closed', closed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(params.currentFyId);

      return { success: true, nextFyId: params.nextFyId };
    },
    loadAfter: (res) => ({ ...currentFy, status: 'closed', nextFyId: res.nextFyId }),
    context: {
      userId: params.userId || 'admin',
      reason: params.reason || `Year-end closing of ${currentFy.label} and rollover to ${params.nextFyLabel}`
    }
  });
}

export function reopenFinancialYear(
  db: SqliteDatabase,
  fyId: string,
  reason: string,
  userId: string = 'admin'
): boolean {
  const currentFy = db.prepare('SELECT * FROM financial_years WHERE id = ?').get(fyId) as any;
  if (!currentFy) throw new Error(`Financial year "${fyId}" not found.`);
  if (currentFy.status !== 'closed') throw new Error(`Financial year "${currentFy.label}" is not closed.`);

  return withAudit({
    db,
    entityType: 'financial_year',
    entityId: fyId,
    action: 'UNLOCK',
    loadBefore: () => currentFy,
    operation: () => {
      db.prepare(`
        UPDATE financial_years
        SET status = 'open', closed_at = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(fyId);
      return true;
    },
    loadAfter: () => ({ ...currentFy, status: 'open', closed_at: null }),
    context: { userId, reason }
  });
}
