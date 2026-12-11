/**
 * LekhaPro: Financial Year Queries
 * Rule: Strictly < 300 lines. All money integer paise.
 */

import type { SqliteDatabase } from '../types';
import {
  performYearEndPreCheck,
  executeYearEndClosing,
  reopenFinancialYear,
  type CloseYearParams,
  type YearEndCheckResult
} from '../../engine/yearEndClosing';
import { syncFinancialYearsFromBooks } from '../../engine/fyHelper';

export interface FinancialYearRow {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  status: 'open' | 'closed';
  closed_at: string | null;
  created_at: string;
  updated_at: string;
}

export function getAllFinancialYearsQuery(db: SqliteDatabase): FinancialYearRow[] {
  return db
    .prepare('SELECT * FROM financial_years ORDER BY start_date DESC')
    .all() as FinancialYearRow[];
}

export function syncAndListFinancialYearsQuery(db: SqliteDatabase): FinancialYearRow[] {
  syncFinancialYearsFromBooks(db);
  return getAllFinancialYearsQuery(db);
}

export function getActiveFinancialYearQuery(db: SqliteDatabase): FinancialYearRow | null {
  const row = db
    .prepare("SELECT * FROM financial_years WHERE status = 'open' ORDER BY start_date DESC LIMIT 1")
    .get() as FinancialYearRow | undefined;
  return row || null;
}

export function getLedgerFyOpeningQuery(
  db: SqliteDatabase,
  fyId: string
): Array<{ ledger_id: string; amount_paise: number; dr_cr: 'Dr' | 'Cr' }> {
  return db
    .prepare('SELECT ledger_id, amount_paise, dr_cr FROM ledger_fy_opening WHERE fy_id = ?')
    .all(fyId) as any[];
}

export function preCheckYearEndQuery(db: SqliteDatabase, fyId: string): YearEndCheckResult {
  return performYearEndPreCheck(db, fyId);
}

export function closeFinancialYearQuery(
  db: SqliteDatabase,
  params: CloseYearParams
): { success: boolean; nextFyId: string } {
  return executeYearEndClosing(db, params);
}

export function reopenFinancialYearQuery(
  db: SqliteDatabase,
  params: { fyId: string; reason: string; userId?: string }
): boolean {
  return reopenFinancialYear(db, params.fyId, params.reason, params.userId);
}
