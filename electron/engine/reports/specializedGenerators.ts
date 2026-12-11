import type { SqliteDatabase } from '../types';

export interface LedgerStatementRow {
  id: string;
  date: string;
  voucherNumber: string;
  voucherType: string;
  particulars: string;
  narration?: string | null;
  debitPaise: number;
  creditPaise: number;
  runningBalancePaise: number;
}

export function generateLedgerStatementData(
  db: SqliteDatabase,
  params: { ledgerId?: string; fromDate?: string; toDate?: string }
): { rows: LedgerStatementRow[]; openingPaise: number; closingPaise: number; totalDrPaise: number; totalCrPaise: number } {
  const ledgerId = params.ledgerId;
  const fromDate = params.fromDate || '1970-01-01';
  const toDate = params.toDate || '2099-12-31';

  if (!ledgerId) {
    return { rows: [], openingPaise: 0, closingPaise: 0, totalDrPaise: 0, totalCrPaise: 0 };
  }

  // 1. Get initial opening balance
  const ledger = db.prepare(`SELECT opening_balance_paise, opening_balance_type FROM ledgers WHERE id = ?`).get(ledgerId) as any;
  let running = 0;
  if (ledger) {
    const rawOpening = ledger.opening_balance_paise || 0;
    running = ledger.opening_balance_type === 'Cr' ? -rawOpening : rawOpening;
  }

  // 2. Add movements prior to fromDate
  const prior = db.prepare(`
    SELECT type, SUM(amount_paise) as total
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    WHERE ve.ledger_id = ? AND v.date < ? AND v.is_cancelled = 0
    GROUP BY type
  `).all(ledgerId, fromDate) as { type: string; total: number }[];

  for (const p of prior) {
    if (p.type === 'Dr') running += p.total;
    else running -= p.total;
  }

  const openingPaise = running;

  // 3. Get entries in date range
  const entries = db.prepare(`
    SELECT 
      v.id, v.date, v.voucher_number as voucherNumber, v.voucher_type as voucherType,
      v.narration, ve.type, ve.amount_paise, pl.name as party_name
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE ve.ledger_id = ? AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0
    ORDER BY v.date ASC, v.created_at ASC
  `).all(ledgerId, fromDate, toDate) as any[];

  let totalDrPaise = 0;
  let totalCrPaise = 0;
  const rows: LedgerStatementRow[] = [];

  for (const e of entries) {
    const dr = e.type === 'Dr' ? e.amount_paise : 0;
    const cr = e.type === 'Cr' ? e.amount_paise : 0;
    running += (dr - cr);
    totalDrPaise += dr;
    totalCrPaise += cr;

    rows.push({
      id: e.id,
      date: e.date,
      voucherNumber: e.voucherNumber,
      voucherType: e.voucherType,
      particulars: e.party_name || e.narration || e.voucherType,
      narration: e.narration,
      debitPaise: dr,
      creditPaise: cr,
      runningBalancePaise: running
    });
  }

  return {
    rows,
    openingPaise,
    closingPaise: running,
    totalDrPaise,
    totalCrPaise
  };
}

export function generateCashBookData(
  db: SqliteDatabase,
  params: { fromDate?: string; toDate?: string }
): { rows: any[]; openingPaise: number; closingPaise: number; totalDrPaise: number; totalCrPaise: number } {
  const cashLedger = db.prepare(`
    SELECT id, name FROM ledgers WHERE is_bank_or_cash = 1 AND name LIKE '%Cash%' LIMIT 1
  `).get() as any;

  if (!cashLedger) {
    return { rows: [], openingPaise: 0, closingPaise: 0, totalDrPaise: 0, totalCrPaise: 0 };
  }

  return generateLedgerStatementData(db, { ledgerId: cashLedger.id, ...params });
}

export function generateBankBookData(
  db: SqliteDatabase,
  params: { fromDate?: string; toDate?: string; bankLedgerId?: string }
): { rows: any[]; openingPaise: number; closingPaise: number; totalDrPaise: number; totalCrPaise: number } {
  let bankId = params.bankLedgerId;
  if (!bankId) {
    const bank = db.prepare(`
      SELECT id, name FROM ledgers WHERE is_bank_or_cash = 1 AND name NOT LIKE '%Cash%' LIMIT 1
    `).get() as any;
    bankId = bank?.id;
  }

  if (!bankId) {
    return { rows: [], openingPaise: 0, closingPaise: 0, totalDrPaise: 0, totalCrPaise: 0 };
  }

  return generateLedgerStatementData(db, { ledgerId: bankId, ...params });
}

export function generateAgeingData(
  db: SqliteDatabase,
  type: 'receivables' | 'payables',
  asOnDate?: string
): any[] {
  const targetDate = asOnDate || new Date().toISOString().slice(0, 10);
  const targetGroupPattern = type === 'receivables' ? '%debtor%' : '%creditor%';
  const altGroupPattern = type === 'receivables' ? '%receivable%' : '%payable%';

  // Find only customer/supplier party ledgers (never Cash/Bank/Fixed Assets)
  const ledgers = db.prepare(`
    SELECT l.id, l.name, l.opening_balance_paise, l.opening_balance_type
    FROM ledgers l
    JOIN account_groups g ON l.group_id = g.id
    WHERE LOWER(g.name) LIKE ? OR LOWER(g.name) LIKE ?
  `).all(targetGroupPattern, altGroupPattern) as any[];

  const results: any[] = [];

  for (const l of ledgers) {
    // Calculate total balance up to asOnDate
    const entries = db.prepare(`
      SELECT ve.type, ve.amount_paise, v.date
      FROM voucher_entries ve
      JOIN vouchers v ON ve.voucher_id = v.id
      WHERE ve.ledger_id = ? AND v.date <= ? AND v.is_cancelled = 0
      ORDER BY v.date DESC
    `).all(l.id, targetDate) as any[];

    let balance = (l.opening_balance_type === (type === 'receivables' ? 'Dr' : 'Cr'))
      ? l.opening_balance_paise
      : -l.opening_balance_paise;

    for (const e of entries) {
      if (type === 'receivables') {
        balance += (e.type === 'Dr' ? e.amount_paise : -e.amount_paise);
      } else {
        balance += (e.type === 'Cr' ? e.amount_paise : -e.amount_paise);
      }
    }

    if (balance <= 0) continue; // Only report outstanding positive dues

    let current = 0;
    let days31to60 = 0;
    let days61to90 = 0;
    let days90Plus = 0;
    let remainingToBucket = balance;

    // Allocate balance to recent vouchers
    for (const e of entries) {
      if (remainingToBucket <= 0) break;
      const expectedType = type === 'receivables' ? 'Dr' : 'Cr';
      if (e.type !== expectedType) continue;

      const amt = Math.min(e.amount_paise, remainingToBucket);
      const daysDiff = Math.max(0, Math.floor((new Date(targetDate).getTime() - new Date(e.date).getTime()) / (1000 * 60 * 60 * 24)));

      if (daysDiff <= 30) current += amt;
      else if (daysDiff <= 60) days31to60 += amt;
      else if (daysDiff <= 90) days61to90 += amt;
      else days90Plus += amt;

      remainingToBucket -= amt;
    }

    if (remainingToBucket > 0) {
      days90Plus += remainingToBucket;
    }

    results.push({
      partyId: l.id,
      partyName: l.name,
      currentPaise: current,
      days31To60Paise: days31to60,
      days61To90Paise: days61to90,
      days90PlusPaise: days90Plus,
      totalOutstandingPaise: balance
    });
  }

  return results;
}
