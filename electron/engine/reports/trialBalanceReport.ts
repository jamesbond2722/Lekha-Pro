import type { SqliteDatabase } from '../../db/types';
import type { TrialBalanceReport, TrialBalanceItem, TrialBalanceGroupMeta } from './types';
import { diagnoseTrialBalanceDifference } from './trialBalanceDiagnostics';

export interface TrialBalanceFilter {
  fromDate?: string;
  toDate?: string;
  includeZero?: boolean;
}

interface Movement {
  dr: number;
  cr: number;
}

function applyMovementRow(
  target: Map<string, Movement>,
  ledgerId: string,
  entryType: string,
  delta: number
): void {
  if (!delta) return;
  const cur = target.get(ledgerId) || { dr: 0, cr: 0 };
  if (entryType === 'Dr') cur.dr += delta;
  else if (entryType === 'Cr') cur.cr += delta;
  if (cur.dr === 0 && cur.cr === 0) target.delete(ledgerId);
  else target.set(ledgerId, cur);
}

/**
 * Computes pre-period (opening movement) and in-period debit/credit totals per ledger
 * in a SINGLE SQLite pass, halving scan time at 50k+ vouchers.
 */
function movementsSinglePass(
  db: SqliteDatabase,
  fromDate?: string,
  toDate?: string
): { before: Map<string, Movement>; period: Map<string, Movement> } {
  let hasNullDate = true;
  try {
    hasNullDate = Boolean(db.prepare('SELECT 1 FROM voucher_entries WHERE voucher_date IS NULL LIMIT 1').get());
  } catch {
    hasNullDate = true;
  }

  const before = new Map<string, Movement>();
  const period = new Map<string, Movement>();

  if (!hasNullDate) {
    const buildFastArgs = () => {
      const p: unknown[] = [];
      const bExpr = fromDate
        ? (() => { p.push(fromDate); return 'SUM(CASE WHEN ve.voucher_date < ? THEN ve.amount_paise ELSE 0 END)'; })()
        : '0';
      const pExpr = fromDate
        ? (() => { p.push(fromDate); return 'SUM(CASE WHEN ve.voucher_date >= ? THEN ve.amount_paise ELSE 0 END)'; })()
        : 'SUM(ve.amount_paise)';
      return { p, bExpr, pExpr };
    };

    const q1 = buildFastArgs();
    const where1 = toDate ? (q1.p.push(toDate), 'WHERE ve.voucher_date <= ?') : '';
    const rows = db.prepare(`
      SELECT
        ve.ledger_id,
        ve.type,
        ${q1.bExpr} as before_amt,
        ${q1.pExpr} as period_amt
      FROM voucher_entries ve
      ${where1}
      GROUP BY ve.ledger_id, ve.type
    `).all(...q1.p) as any[];

    for (const row of rows) {
      applyMovementRow(before, row.ledger_id, row.type, row.before_amt || 0);
      applyMovementRow(period, row.ledger_id, row.type, row.period_amt || 0);
    }

    let hasInactive = false;
    try {
      hasInactive = Boolean(
        db.prepare('SELECT 1 FROM vouchers WHERE is_cancelled = 1 OR COALESCE(is_optional, 0) = 1 LIMIT 1').get()
      );
    } catch {
      hasInactive = false;
    }

    if (hasInactive) {
      const q2 = buildFastArgs();
      const extraTo = toDate ? (q2.p.push(toDate), ' AND ve.voucher_date <= ?') : '';
      const inactiveRows = db.prepare(`
        SELECT
          ve.ledger_id,
          ve.type,
          ${q2.bExpr} as before_amt,
          ${q2.pExpr} as period_amt
        FROM vouchers v
        INNER JOIN voucher_entries ve ON ve.voucher_id = v.id
        WHERE (v.is_cancelled = 1 OR COALESCE(v.is_optional, 0) = 1)${extraTo}
        GROUP BY ve.ledger_id, ve.type
      `).all(...q2.p) as any[];

      for (const row of inactiveRows) {
        applyMovementRow(before, row.ledger_id, row.type, -(row.before_amt || 0));
        applyMovementRow(period, row.ledger_id, row.type, -(row.period_amt || 0));
      }
    }

    return { before, period };
  }

  const params: unknown[] = [];
  const beforeDr = fromDate
    ? (() => { params.push(fromDate); return `SUM(CASE WHEN v.date < ? AND ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END)`; })()
    : '0';
  const beforeCr = fromDate
    ? (() => { params.push(fromDate); return `SUM(CASE WHEN v.date < ? AND ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END)`; })()
    : '0';
  const periodPred = fromDate ? (() => { params.push(fromDate); return `v.date >= ?`; })() : '1=1';
  const periodCrPred = fromDate ? (() => { params.push(fromDate); return `v.date >= ?`; })() : '1=1';

  let where = 'WHERE v.is_cancelled = 0 AND COALESCE(v.is_optional, 0) = 0';
  if (toDate) {
    where += ' AND v.date <= ?';
    params.push(toDate);
  }
  const sql = `
    SELECT
      ve.ledger_id,
      ${beforeDr} as before_dr,
      ${beforeCr} as before_cr,
      SUM(CASE WHEN ${periodPred} AND ve.type = 'Dr' THEN ve.amount_paise ELSE 0 END) as period_dr,
      SUM(CASE WHEN ${periodCrPred} AND ve.type = 'Cr' THEN ve.amount_paise ELSE 0 END) as period_cr
    FROM voucher_entries ve
    INNER JOIN vouchers v ON ve.voucher_id = v.id
    ${where}
    GROUP BY ve.ledger_id
  `;

  const rows = db.prepare(sql).all(...params) as any[];
  for (const row of rows) {
    if (row.before_dr || row.before_cr) before.set(row.ledger_id, { dr: row.before_dr || 0, cr: row.before_cr || 0 });
    if (row.period_dr || row.period_cr) period.set(row.ledger_id, { dr: row.period_dr || 0, cr: row.period_cr || 0 });
  }
  return { before, period };
}

export function generateTrialBalanceReport(
  db: SqliteDatabase,
  filter?: TrialBalanceFilter
): TrialBalanceReport {
  const groups = db.prepare(`
    SELECT id, name, local_name, parent_group_id, nature
    FROM account_groups
    ORDER BY nature ASC, name ASC
  `).all().map((g: any): TrialBalanceGroupMeta => ({
    id: g.id,
    name: g.name,
    localName: g.local_name ?? null,
    parentGroupId: g.parent_group_id ?? null,
    nature: g.nature ?? undefined
  }));

  const ledgers = db.prepare(`
    SELECT l.*, g.name as group_name
    FROM ledgers l
    LEFT JOIN account_groups g ON l.group_id = g.id
    WHERE l.is_active = 1
    ORDER BY g.nature ASC, l.name ASC
  `).all() as any[];

  // 1. Fold pre-period movement into opening and extract period Dr/Cr in one pass.
  const { before, period } = movementsSinglePass(db, filter?.fromDate, filter?.toDate);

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

    if (!filter?.includeZero && openingSigned === 0 && moved.dr === 0 && moved.cr === 0) {
      continue; // Untouched account with nothing to show.
    }

    const openingPaise = Math.abs(openingSigned);

    items.push({
      ledgerId: l.id,
      ledgerName: l.name,
      groupId: l.group_id || undefined,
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

  const isBalanced = totalClosingDrPaise === totalClosingCrPaise;
  const diagnostics =
    !isBalanced || (totalDebitPaise === 0 && totalCreditPaise === 0)
      ? diagnoseTrialBalanceDifference(db, filter)
      : undefined;

  return {
    items,
    groups,
    totalOpeningDrPaise,
    totalOpeningCrPaise,
    totalDebitPaise,
    totalCreditPaise,
    totalClosingDrPaise,
    totalClosingCrPaise,
    isBalanced,
    diagnostics
  };
}
