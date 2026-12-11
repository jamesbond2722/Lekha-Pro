import * as fs from 'fs';
import * as path from 'path';
import Database from 'better-sqlite3';
import type { SqliteDatabase } from '../db/types';
import { getFyForIsoDate, ensureFinancialYearForDate, syncFinancialYearsFromBooks } from './fyHelper';
import { generateTrialBalanceReport } from './reports/trialBalanceReport';
import { generateProfitAndLossReport } from './reports/pnlReport';
import { generateStockSummaryReport } from './reports/stockSummaryReport';

export interface SplitCompanyParams {
  sourcePath: string;
  splitDate: string;
  archiveFilePath?: string;
  activeFilePath?: string;
  capitalLedgerId?: string;
}

export interface SplitCompanyResult {
  success: boolean;
  splitDate: string;
  archiveFilePath: string;
  activeFilePath: string;
  prunedFromActiveCount: number;
  prunedFromArchiveCount: number;
  carriedNetProfitPaise: number;
  stockItemsUpdated: number;
}

function previousIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map((n) => parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function formatDmy(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}-${m}-${y}`;
}

function uniquePath(candidate: string): string {
  if (!fs.existsSync(candidate)) return candidate;
  const dir = path.dirname(candidate);
  const ext = path.extname(candidate);
  const stem = path.basename(candidate, ext);
  return path.join(dir, `${stem}_${Date.now()}${ext}`);
}

function deleteVouchersMatching(db: SqliteDatabase, whereClause: string, param: string): number {
  const ids = (db.prepare(`SELECT id FROM vouchers WHERE ${whereClause}`).all(param) as Array<{ id: string }>).map(
    (r) => r.id
  );
  if (ids.length === 0) return 0;

  // Clear non-cascading FK references before deleting voucher rows
  const cleanupStatements: Array<[string, string]> = [
    ['voucher_links', 'from_voucher_id = ? OR to_voucher_id = ?'],
    ['bank_statement_lines', 'matched_voucher_id = ?'],
    ['cheque_register', 'voucher_id = ?'],
    ['batch_movements', 'voucher_id = ?'],
    ['serials', 'purchase_voucher_id = ?'],
    ['serials', 'sale_voucher_id = ?'],
    ['physical_stock_counts', 'adjustment_voucher_id = ?'],
    ['godown_transfers', 'dispatch_voucher_id = ? OR receipt_voucher_id = ?'],
    ['gstr2b_reconciliations', 'matched_voucher_id = ?'],
    ['tds_deductions', 'voucher_id = ?']
  ];

  const hasTable = (table: string) =>
    Boolean(db.prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name=?`).get(table));

  const nullRefs = (table: string, col: string, vid: string) => {
    if (!hasTable(table)) return;
    try {
      db.prepare(`UPDATE ${table} SET ${col} = NULL WHERE ${col} = ?`).run(vid);
    } catch {
      // Ignore if column doesn't allow null; handled by DELETE below
    }
  };

  for (const vid of ids) {
    nullRefs('bank_statement_lines', 'matched_voucher_id', vid);
    nullRefs('cheque_register', 'voucher_id', vid);
    nullRefs('serials', 'purchase_voucher_id', vid);
    nullRefs('serials', 'sale_voucher_id', vid);
    nullRefs('physical_stock_counts', 'adjustment_voucher_id', vid);
    nullRefs('godown_transfers', 'dispatch_voucher_id', vid);
    nullRefs('godown_transfers', 'receipt_voucher_id', vid);
    nullRefs('gstr2b_reconciliations', 'matched_voucher_id', vid);
    nullRefs('tds_deductions', 'voucher_id', vid);

    for (const [table, cond] of cleanupStatements) {
      if (!hasTable(table)) continue;
      if (table === 'voucher_links' || table === 'batch_movements') {
        const argCount = (cond.match(/\?/g) || []).length;
        db.prepare(`DELETE FROM ${table} WHERE ${cond}`).run(...Array(argCount).fill(vid));
      }
    }
    db.prepare('DELETE FROM vouchers WHERE id = ?').run(vid);
  }

  return ids.length;
}

export function splitCompanyDatabase(params: SplitCompanyParams): SplitCompanyResult {
  const splitDate = params.splitDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(splitDate)) {
    throw new Error('Split date must be in YYYY-MM-DD format.');
  }
  if (!fs.existsSync(params.sourcePath)) {
    throw new Error(`Source company file not found: ${params.sourcePath}`);
  }

  const dayBefore = previousIsoDate(splitDate);
  const dir = path.dirname(params.sourcePath);
  const baseName = path.basename(params.sourcePath, '.lekha');
  const archiveFilePath = uniquePath(params.archiveFilePath || path.join(dir, `${baseName}_upto_${dayBefore}.lekha`));
  const activeFilePath = uniquePath(params.activeFilePath || path.join(dir, `${baseName}_from_${splitDate}.lekha`));

  // Flush any pending WAL frames into the main .lekha file before copying
  const srcFlush = new Database(params.sourcePath);
  try {
    srcFlush.pragma('wal_checkpoint(TRUNCATE)');
  } finally {
    srcFlush.close();
  }

  fs.copyFileSync(params.sourcePath, archiveFilePath);
  fs.copyFileSync(params.sourcePath, activeFilePath);

  let prunedFromArchiveCount = 0;
  let prunedFromActiveCount = 0;
  let carriedNetProfitPaise = 0;
  let stockItemsUpdated = 0;

  let archiveDb: Database.Database | null = null;
  let activeDb: Database.Database | null = null;

  try {
    // 1. Archive copy: keep vouchers < splitDate
    archiveDb = new Database(archiveFilePath);
    archiveDb.pragma('foreign_keys = ON');
    archiveDb.transaction(() => {
      const archiveSqlite = archiveDb! as unknown as SqliteDatabase;
      const settings = archiveDb!
        .prepare('SELECT company_name, financial_year_start, books_beginning_from FROM settings LIMIT 1')
        .get() as { company_name: string; financial_year_start?: string; books_beginning_from?: string } | undefined;
      prunedFromArchiveCount = deleteVouchersMatching(archiveSqlite, 'date >= ?', splitDate);

      const archiveEndFy = getFyForIsoDate(dayBefore);
      const rawStart = settings?.financial_year_start || '';
      const rawBooks = settings?.books_beginning_from || '';
      const archiveFyStart = rawStart && rawStart <= dayBefore ? rawStart : archiveEndFy.startDate;
      const archiveBooksFrom = rawBooks && rawBooks <= archiveFyStart ? rawBooks : archiveFyStart;
      const labelName = `${settings?.company_name || 'Company'} (Up to ${formatDmy(dayBefore)})`;
      archiveDb!
        .prepare(
          'UPDATE settings SET company_name = ?, financial_year_start = ?, financial_year_end = ?, books_beginning_from = ?, updated_at = CURRENT_TIMESTAMP'
        )
        .run(labelName, archiveFyStart, dayBefore, archiveBooksFrom);

      archiveDb!.prepare('DELETE FROM ledger_fy_opening WHERE fy_id IN (SELECT id FROM financial_years WHERE start_date >= ?)').run(splitDate);
      archiveDb!.prepare('DELETE FROM stock_fy_opening WHERE fy_id IN (SELECT id FROM financial_years WHERE start_date >= ?)').run(splitDate);
      archiveDb!.prepare('DELETE FROM financial_years WHERE start_date >= ?').run(splitDate);
      ensureFinancialYearForDate(archiveSqlite, dayBefore);
      archiveDb!.prepare(`UPDATE financial_years SET status = 'closed', closed_at = CURRENT_TIMESTAMP WHERE end_date <= ?`).run(dayBefore);
      archiveDb!
        .prepare(`INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by) VALUES (?, 'company_settings', 'current', 'update', ?, 'System')`)
        .run(`aud_split_arch_${Date.now()}`, JSON.stringify({ event: 'split_archive', splitDate, prunedFromArchiveCount }));
    })();
    archiveDb.close();
    archiveDb = null;

    // 2. Active new-period copy: carry closing balances as opening & keep vouchers >= splitDate
    activeDb = new Database(activeFilePath);
    activeDb.pragma('foreign_keys = ON');
    const sqlite = activeDb as unknown as SqliteDatabase;

    const tbBefore = generateTrialBalanceReport(sqlite, { toDate: dayBefore });
    const pnlBefore = generateProfitAndLossReport(sqlite, { toDate: dayBefore });
    const stockBefore = generateStockSummaryReport(sqlite, { toDate: dayBefore });
    carriedNetProfitPaise = pnlBefore.netProfitPaise;

    activeDb.transaction(() => {
      const settings = activeDb!.prepare('SELECT company_name FROM settings LIMIT 1').get() as { company_name: string } | undefined;
      const tbMap = new Map(tbBefore.items.map((i) => [i.ledgerId, i]));

      let targetCapId = params.capitalLedgerId;
      if (!targetCapId) {
        const capRow = activeDb!
          .prepare(
            `SELECT l.id FROM ledgers l JOIN account_groups g ON l.group_id = g.id
             WHERE LOWER(g.name) LIKE '%capital%' OR LOWER(g.name) LIKE '%reserves%'
             ORDER BY CASE WHEN LOWER(g.name) LIKE '%capital%' THEN 0 ELSE 1 END
             LIMIT 1`
          )
          .get() as { id: string } | undefined;
        targetCapId = capRow?.id;
      }

      const allLedgers = activeDb!
        .prepare(`SELECT l.id, g.nature FROM ledgers l JOIN account_groups g ON l.group_id = g.id`)
        .all() as Array<{ id: string; nature: string }>;

      // Carry true Net Profit (including Closing Stock) into Capital and balance TB via Stock-in-Hand opening.
      const totalStockClosingPaise = stockBefore.reduce((sum, s) => sum + (s.closingValuePaise || 0), 0);

      const updLedger = activeDb!.prepare('UPDATE ledgers SET opening_balance_paise = ?, opening_balance_type = ? WHERE id = ?');

      for (const l of allLedgers) {
        if (l.nature === 'Income' || l.nature === 'Expense') {
          updLedger.run(0, l.nature === 'Income' ? 'Cr' : 'Dr', l.id);
          continue;
        }
        const row = tbMap.get(l.id);
        let signed = row ? row.closingDrPaise - row.closingCrPaise : 0;
        if (targetCapId && l.id === targetCapId) {
          signed -= carriedNetProfitPaise;
        }
        updLedger.run(Math.abs(signed), signed >= 0 ? 'Dr' : 'Cr', l.id);
      }

      if (totalStockClosingPaise > 0) {
        const stockLed = activeDb!
          .prepare(
            `SELECT l.id FROM ledgers l JOIN account_groups g ON l.group_id = g.id
             WHERE g.id = 'grp_stock_in_hand' OR LOWER(g.name) = 'stock-in-hand'
             ORDER BY l.rowid ASC LIMIT 1`
          )
          .get() as { id: string } | undefined;
        if (stockLed) {
          updLedger.run(totalStockClosingPaise, 'Dr', stockLed.id);
        } else {
          const stockGrp = activeDb!
            .prepare(`SELECT id FROM account_groups WHERE id = 'grp_stock_in_hand' OR LOWER(name) = 'stock-in-hand' LIMIT 1`)
            .get() as { id: string } | undefined;
          if (stockGrp) {
            activeDb!
              .prepare(
                `INSERT INTO ledgers (id, name, group_id, opening_balance_paise, opening_balance_type, is_active)
                 VALUES (?, 'Stock-in-Hand (Opening)', ?, ?, 'Dr', 1)`
              )
              .run(`led_stock_op_${Date.now()}`, stockGrp.id, totalStockClosingPaise);
          }
        }
      }

      const updStock = activeDb!.prepare('UPDATE stock_items SET opening_qty_milli = ?, opening_rate_paise = ?, opening_value_paise = ? WHERE id = ?');
      for (const s of stockBefore) {
        updStock.run(s.closingQtyMilli, s.avgRatePaise || 0, s.closingValuePaise, s.id);
        stockItemsUpdated += 1;
      }

      prunedFromActiveCount = deleteVouchersMatching(sqlite, 'date < ?', splitDate);

      const newFy = getFyForIsoDate(splitDate);
      const labelName = `${settings?.company_name || 'Company'} (From ${formatDmy(splitDate)})`;
      activeDb!
        .prepare('UPDATE settings SET company_name = ?, financial_year_start = ?, financial_year_end = ?, books_beginning_from = ?, updated_at = CURRENT_TIMESTAMP')
        .run(labelName, newFy.startDate, newFy.endDate, splitDate);

      activeDb!.prepare('DELETE FROM ledger_fy_opening').run();
      activeDb!.prepare('DELETE FROM stock_fy_opening').run();
      activeDb!.prepare('UPDATE voucher_series SET fy_id = NULL WHERE fy_id IN (SELECT id FROM financial_years WHERE end_date < ?)').run(splitDate);
      try {
        activeDb!.prepare('DELETE FROM budgets WHERE fy_id IN (SELECT id FROM financial_years WHERE end_date < ?)').run(splitDate);
      } catch {
        // Optional budgets table
      }
      activeDb!.prepare('DELETE FROM financial_years WHERE end_date < ?').run(splitDate);
      ensureFinancialYearForDate(sqlite, splitDate);
      syncFinancialYearsFromBooks(sqlite);

      activeDb!
        .prepare(`INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by) VALUES (?, 'company_settings', 'current', 'update', ?, 'System')`)
        .run(`aud_split_act_${Date.now()}`, JSON.stringify({ event: 'split_active', splitDate, prunedFromActiveCount, carriedNetProfitPaise }));
    })();
    activeDb.close();
    activeDb = null;

    return {
      success: true,
      splitDate,
      archiveFilePath,
      activeFilePath,
      prunedFromActiveCount,
      prunedFromArchiveCount,
      carriedNetProfitPaise,
      stockItemsUpdated
    };
  } catch (err) {
    try { archiveDb?.close(); } catch {}
    try { activeDb?.close(); } catch {}
    try { if (fs.existsSync(archiveFilePath)) fs.unlinkSync(archiveFilePath); } catch {}
    try { if (fs.existsSync(activeFilePath)) fs.unlinkSync(activeFilePath); } catch {}
    throw err;
  }
}
