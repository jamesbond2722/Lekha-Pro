import type { SqliteDatabase } from '../../db/types';
import type { TrialBalanceReport, TrialBalanceItem } from './types';

export interface TrialBalanceFilter {
  fromDate?: string;
  toDate?: string;
}

export function generateTrialBalanceReport(
  db: SqliteDatabase,
  filter?: TrialBalanceFilter
): TrialBalanceReport {
  // Query all active ledgers with their group details
  const ledgers = db.prepare(`
    SELECT l.*, g.name as group_name
    FROM ledgers l
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1
    ORDER BY g.nature ASC, l.name ASC
  `).all() as any[];

  // Build movement query based on date filter (excluding cancelled vouchers)
  let movementSql = `
    SELECT 
      ve.ledger_id,
      SUM(CASE WHEN ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as total_dr,
      SUM(CASE WHEN ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as total_cr
    FROM voucher_entries ve
    INNER JOIN vouchers v ON ve.voucher_id = v.id
    WHERE v.is_cancelled = 0
  `;
  const params: any[] = [];

  if (filter?.fromDate) {
    movementSql += ' AND v.date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    movementSql += ' AND v.date <= ?';
    params.push(filter.toDate);
  }

  movementSql += ' GROUP BY ve.ledger_id';

  const movementRows = db.prepare(movementSql).all(...params) as any[];
  const movements = new Map<string, { dr: number; cr: number }>();
  for (const row of movementRows) {
    movements.set(row.ledger_id, { dr: row.total_dr, cr: row.total_cr });
  }

  const items: TrialBalanceItem[] = [];
  let totalOpeningDrPaise = 0;
  let totalOpeningCrPaise = 0;
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;
  let totalClosingDrPaise = 0;
  let totalClosingCrPaise = 0;

  for (const l of ledgers) {
    const isDr = l.opening_balance_type === 'Dr';
    const openingDr = isDr ? l.opening_balance_paise : 0;
    const openingCr = !isDr ? l.opening_balance_paise : 0;

    const m = movements.get(l.id) || { dr: 0, cr: 0 };
    const debitMovement = m.dr;
    const creditMovement = m.cr;

    if (openingDr === 0 && openingCr === 0 && debitMovement === 0 && creditMovement === 0) {
      continue; // Skip zero-balance untouched accounts for clean report
    }

    const netDr = openingDr + debitMovement;
    const netCr = openingCr + creditMovement;

    let closingDr = 0;
    let closingCr = 0;

    if (netDr >= netCr) {
      closingDr = netDr - netCr;
    } else {
      closingCr = netCr - netDr;
    }

    const item: TrialBalanceItem = {
      ledgerId: l.id,
      ledgerName: l.name,
      groupName: l.group_name || 'General',
      openingPaise: l.opening_balance_paise,
      openingType: l.opening_balance_type,
      debitPaise: debitMovement,
      creditPaise: creditMovement,
      closingDrPaise: closingDr,
      closingCrPaise: closingCr
    };

    items.push(item);

    totalOpeningDrPaise += openingDr;
    totalOpeningCrPaise += openingCr;
    totalDebitPaise += debitMovement;
    totalCreditPaise += creditMovement;
    totalClosingDrPaise += closingDr;
    totalClosingCrPaise += closingCr;
  }

  const isBalanced = totalClosingDrPaise === totalClosingCrPaise;

  return {
    items,
    totalOpeningDrPaise,
    totalOpeningCrPaise,
    totalDebitPaise,
    totalCreditPaise,
    totalClosingDrPaise,
    totalClosingCrPaise,
    isBalanced
  };
}
