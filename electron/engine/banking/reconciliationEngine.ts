/**
 * LekhaPro: Bank Reconciliation Statement (BRS) Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (all integer paise).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import type { BankReconRecord, BrsStatement } from './types';

export function reconcileVoucherEntry(
  db: SqliteDatabase,
  input: {
    voucherEntryId: string;
    bankLedgerId: string;
    bankDate: string;
    statementRef?: string;
    context?: any;
  }
): BankReconRecord {
  const existing = db.prepare('SELECT id FROM bank_recon WHERE voucher_entry_id = ?').get(input.voucherEntryId) as { id: string } | undefined;
  const id = existing ? existing.id : `br_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  return withAudit<BankReconRecord>({
    db,
    entityType: 'bank_recon',
    entityId: id,
    action: existing ? 'ALTER' : 'CREATE',
    loadBefore: () => existing ? db.prepare('SELECT * FROM bank_recon WHERE id = ?').get(id) : null,
    operation: () => {
      if (existing) {
        db.prepare(`
          UPDATE bank_recon SET
            bank_date = ?, statement_ref = ?, reconciled_at = ?, reconciled_by = ?
          WHERE id = ?
        `).run(input.bankDate, input.statementRef || null, now, input.context?.userId || 'User', id);
      } else {
        db.prepare(`
          INSERT INTO bank_recon (
            id, voucher_entry_id, bank_ledger_id, bank_date,
            statement_ref, reconciled_at, reconciled_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          id, input.voucherEntryId, input.bankLedgerId, input.bankDate,
          input.statementRef || null, now, input.context?.userId || 'User'
        );
      }

      return db.prepare('SELECT * FROM bank_recon WHERE id = ?').get(id) as BankReconRecord;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function unreconcileVoucherEntry(
  db: SqliteDatabase,
  voucherEntryId: string,
  context?: any
): boolean {
  const existing = db.prepare('SELECT * FROM bank_recon WHERE voucher_entry_id = ?').get(voucherEntryId) as BankReconRecord | undefined;
  if (!existing) return true;

  return withAudit<boolean>({
    db,
    entityType: 'bank_recon',
    entityId: existing.id,
    action: 'CANCEL',
    loadBefore: () => existing,
    operation: () => {
      db.prepare('DELETE FROM bank_recon WHERE id = ?').run(existing.id);
      return true;
    },
    loadAfter: () => null,
    context
  });
}

export function computeBrsStatement(
  db: SqliteDatabase,
  input: {
    bankLedgerId: string;
    asOfDate: string;
  }
): BrsStatement {
  const ledger = db.prepare('SELECT name, opening_balance_paise, opening_balance_type FROM ledgers WHERE id = ?')
    .get(input.bankLedgerId) as { name: string; opening_balance_paise: number; opening_balance_type: 'Dr' | 'Cr' } | undefined;

  if (!ledger) {
    throw new Error(`Bank ledger with id ${input.bankLedgerId} not found.`);
  }

  // 1. Calculate balance as per company books up to asOfDate
  // Opening balance
  let bookBalance = 0;
  if (ledger.opening_balance_paise) {
    bookBalance = ledger.opening_balance_type === 'Dr'
      ? ledger.opening_balance_paise
      : -ledger.opening_balance_paise;
  }

  // Transaction entries
  const entries = db.prepare(`
    SELECT
      ve.id AS entry_id,
      ve.type,
      ve.amount_paise,
      ve.narration,
      v.id AS voucher_id,
      v.voucher_number,
      v.date,
      br.bank_date,
      cq.cheque_no,
      pl.name AS party_name
    FROM voucher_entries ve
    JOIN vouchers v ON ve.voucher_id = v.id
    LEFT JOIN bank_recon br ON br.voucher_entry_id = ve.id
    LEFT JOIN cheque_register cq ON cq.voucher_entry_id = ve.id OR cq.voucher_id = v.id
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    WHERE ve.ledger_id = ?
      AND v.date <= ?
      AND v.is_cancelled = 0
      AND v.is_optional = 0
    ORDER BY v.date ASC, ve.entry_index ASC
  `).all(input.bankLedgerId, input.asOfDate) as Array<{
    entry_id: string;
    type: 'Dr' | 'Cr';
    amount_paise: number;
    narration: string | null;
    voucher_id: string;
    voucher_number: string;
    date: string;
    bank_date: string | null;
    cheque_no: string | null;
    party_name: string | null;
  }>;

  let amountsNotCredited = 0; // Dr entries not cleared in bank
  let unclearedChequesIssued = 0; // Cr entries not presented to bank
  const unreconciledList: BrsStatement['unreconciledEntries'] = [];

  for (const row of entries) {
    const amt = row.amount_paise;
    if (row.type === 'Dr') {
      bookBalance += amt;
    } else {
      bookBalance -= amt;
    }

    // Is it reconciled in the bank as of asOfDate?
    const isReconciled = row.bank_date && row.bank_date <= input.asOfDate;
    if (!isReconciled) {
      if (row.type === 'Dr') {
        amountsNotCredited += amt;
      } else {
        unclearedChequesIssued += amt;
      }

      unreconciledList.push({
        entryId: row.entry_id,
        voucherId: row.voucher_id,
        voucherNumber: row.voucher_number,
        date: row.date,
        type: row.type,
        amountPaise: amt,
        narration: row.narration,
        partyName: row.party_name || undefined,
        chequeNo: row.cheque_no || undefined
      });
    }
  }

  // Standard accounting BRS formula:
  // Bank Balance = Books Balance + Uncleared Cheques Issued (Cr) - Uncleared Deposits (Dr)
  const balanceAsPerBank = bookBalance + unclearedChequesIssued - amountsNotCredited;
  const expectedDifference = (bookBalance + unclearedChequesIssued - amountsNotCredited) - balanceAsPerBank;

  return {
    bankLedgerId: input.bankLedgerId,
    bankLedgerName: ledger.name,
    asOfDate: input.asOfDate,
    balanceAsPerBooksPaise: bookBalance,
    amountsNotCreditedByBankPaise: amountsNotCredited,
    unclearedChequesIssuedPaise: unclearedChequesIssued,
    balanceAsPerBankPaise: balanceAsPerBank,
    differencePaise: expectedDifference,
    unreconciledEntries: unreconciledList
  };
}
