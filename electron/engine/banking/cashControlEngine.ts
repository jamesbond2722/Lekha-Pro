/**
 * LekhaPro: Cash Controls & Physical Denomination Count Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (integer paise only).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { CashDenominations, CashCountRecord } from './types';

export function calculateDenominationTotalPaise(d: CashDenominations): number {
  return (
    (d.note2000 || 0) * 2000 * 100 +
    (d.note500 || 0) * 500 * 100 +
    (d.note200 || 0) * 200 * 100 +
    (d.note100 || 0) * 100 * 100 +
    (d.note50 || 0) * 50 * 100 +
    (d.note20 || 0) * 20 * 100 +
    (d.note10 || 0) * 10 * 100 +
    (d.note5 || 0) * 5 * 100 +
    (d.coins || 0)
  );
}

export function computeSystemCashBalance(
  db: SqliteDatabase,
  cashLedgerId: string,
  asOfDate: string
): number {
  const ledger = db.prepare('SELECT opening_balance_paise, opening_balance_type FROM ledgers WHERE id = ?')
    .get(cashLedgerId) as { opening_balance_paise: number; opening_balance_type: 'Dr' | 'Cr' } | undefined;

  let balance = 0;
  if (ledger && ledger.opening_balance_paise) {
    balance = ledger.opening_balance_type === 'Dr'
      ? ledger.opening_balance_paise
      : -ledger.opening_balance_paise;
  }

  const entries = db.prepare(`
    SELECT ve.type, ve.amount_paise
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ?
      AND v.date <= ?
      AND v.is_cancelled = 0
      AND v.is_optional = 0
  `).all(cashLedgerId, asOfDate) as Array<{ type: 'Dr' | 'Cr'; amount_paise: number }>;

  for (const row of entries) {
    if (row.type === 'Dr') {
      balance += row.amount_paise;
    } else {
      balance -= row.amount_paise;
    }
  }

  return balance;
}

export function recordCashCount(
  db: SqliteDatabase,
  input: {
    cashLedgerId: string;
    date: string;
    denominations: CashDenominations;
    narration?: string;
    verifiedBy?: string;
    context?: any;
  }
): CashCountRecord {
  const totalPhysical = calculateDenominationTotalPaise(input.denominations);
  const systemBalance = computeSystemCashBalance(db, input.cashLedgerId, input.date);
  const discrepancy = totalPhysical - systemBalance;

  const id = `cc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<CashCountRecord>({
    db,
    entityType: 'cash_count',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO cash_counts (
          id, cash_ledger_id, date,
          note_2000, note_500, note_200, note_100, note_50,
          note_20, note_10, note_5, coins,
          total_physical_paise, system_balance_paise, discrepancy_paise,
          narration, verified_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, input.cashLedgerId, input.date,
        input.denominations.note2000 || 0,
        input.denominations.note500 || 0,
        input.denominations.note200 || 0,
        input.denominations.note100 || 0,
        input.denominations.note50 || 0,
        input.denominations.note20 || 0,
        input.denominations.note10 || 0,
        input.denominations.note5 || 0,
        input.denominations.coins || 0,
        totalPhysical, systemBalance, discrepancy,
        input.narration || null, input.verifiedBy || null, now
      );

      return db.prepare('SELECT * FROM cash_counts WHERE id = ?').get(id) as CashCountRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function checkCashInHandLimit(
  db: SqliteDatabase,
  cashLedgerId: string,
  limitPaise: number = 20000000 // Default ₹2,00,000 in paise
): { exceeds: boolean; currentBalancePaise: number; limitPaise: number; excessPaise: number } {
  const today = new Date().toISOString().slice(0, 10);
  const balance = computeSystemCashBalance(db, cashLedgerId, today);
  const exceeds = balance > limitPaise;

  return {
    exceeds,
    currentBalancePaise: balance,
    limitPaise,
    excessPaise: exceeds ? balance - limitPaise : 0
  };
}

export function getCashCountHistory(
  db: SqliteDatabase,
  cashLedgerId: string,
  fromDate?: string,
  toDate?: string
): CashCountRecord[] {
  let sql = 'SELECT * FROM cash_counts WHERE cash_ledger_id = ?';
  const params: any[] = [cashLedgerId];

  if (fromDate) {
    sql += ' AND date >= ?';
    params.push(fromDate);
  }
  if (toDate) {
    sql += ' AND date <= ?';
    params.push(toDate);
  }

  sql += ' ORDER BY date DESC, created_at DESC';
  return db.prepare(sql).all(...params) as CashCountRecord[];
}
