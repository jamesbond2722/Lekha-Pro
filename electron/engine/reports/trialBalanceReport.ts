import type { SqliteDatabase } from '../../db/types';
import type { TrialBalanceReport, TrialBalanceItem } from './types';

export interface TrialBalanceFilter {
  fromDate?: string;
  toDate?: string;
}

interface Movement {
  dr: number;
  cr: number;
}

/**
 * Debit and credit totals per ledger for one slice of dates.
 *
 * Movements dated BEFORE the start of the reporting period are not lost: they
 * are folded into the opening balance (see below). A Trial Balance for June
 * therefore shows the April and May movement as its opening, exactly as an
 * accountant expects.
 */
function movementByLedger(
  db: SqliteDatabase,
  conditions: string[],
  params: unknown[]
): Map<string, Movement> {
  let sql = `
    SELECT
      ve.ledger_id,
      SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as total_dr,
      SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as total_cr
    FROM voucher_entries ve
    INNER JOIN vouchers v ON ve.voucher_id = v.id
    WHERE v.is_cancelled = 0`;

  for (const condition of conditions) sql += ` AND ${condition}`;
  sql += ' GROUP BY ve.ledger_id';

  const rows = db.prepare(sql).all(...params) as any[];
  const map = new Map<string, Movement>();
  for (const row of rows) {
    map.set(row.ledger_id, { dr: row.total_dr || 0, cr: row.total_cr || 0 });
  }
  return map;
}

export function generateTrialBalanceReport(
  db: SqliteDatabase,
  filter?: TrialBalanceFilter
): TrialBalanceReport {
  const ledgers = db.prepare(`
    SELECT l.*, g.name as group_name
    FROM ledgers l
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1
    ORDER BY g.nature ASC, l.name ASC
  `).all() as any[];

  // 1. Everything before the period start becomes part of the opening balance.
  // With no start date there is no "before": the whole book is movement.
  const before = filter?.fromDate
    ? movementByLedger(db, ['v.date < ?'], [filter.fromDate])
    : new Map<string, Movement>();

  // 2. Only the period itself counts as movement.
  const periodConditions: string[] = [];
  const periodParams: unknown[] = [];
  if (filter?.fromDate) {
    periodConditions.push('v.date >= ?');
    periodParams.push(filter.fromDate);
  }
  if (filter?.toDate) {
    periodConditions.push('v.date <= ?');
    periodParams.push(filter.toDate);
  }
  const period = movementByLedger(db, periodConditions, periodParams);

  const items: TrialBalanceItem[] = [];
  let totalOpeningDrPaise = 0;
  let totalOpeningCrPaise = 0;
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;
  let totalClosingDrPaise = 0;
  let totalClosingCrPaise = 0;

  for (const l of ledgers) {
    const openingIsDr = l.opening_balance_type === 'Dr';
    const baseDr = openingIsDr ? l.opening_balance_paise : 0;
    const baseCr = openingIsDr ? 0 : l.opening_balance_paise;

    const carried = before.get(l.id) || { dr: 0, cr: 0 };
    const openingDr = baseDr + carried.dr;
    const openingCr = baseCr + carried.cr;
    const openingSigned = openingDr - openingCr;

    const moved = period.get(l.id) || { dr: 0, cr: 0 };
    const closingSigned = openingSigned + moved.dr - moved.cr;

    if (openingSigned === 0 && moved.dr === 0 && moved.cr === 0) {
      continue; // Untouched account with nothing to show.
    }

    const openingPaise = Math.abs(openingSigned);

    items.push({
      ledgerId: l.id,
      ledgerName: l.name,
      groupName: l.group_name || 'General',
      openingPaise,
      openingType: openingSigned >= 0 ? 'Dr' : 'Cr',
      debitPaise: moved.dr,
      creditPaise: moved.cr,
      closingDrPaise: closingSigned > 0 ? closingSigned : 0,
      closingCrPaise: closingSigned < 0 ? -closingSigned : 0
    });

    if (openingSigned > 0) totalOpeningDrPaise += openingSigned;
    else totalOpeningCrPaise += -openingSigned;

    totalDebitPaise += moved.dr;
    totalCreditPaise += moved.cr;
    if (closingSigned > 0) totalClosingDrPaise += closingSigned;
    else totalClosingCrPaise += -closingSigned;
  }

  return {
    items,
    totalOpeningDrPaise,
    totalOpeningCrPaise,
    totalDebitPaise,
    totalCreditPaise,
    totalClosingDrPaise,
    totalClosingCrPaise,
    isBalanced: totalClosingDrPaise === totalClosingCrPaise
  };
}
