/**
 * LekhaPro: Cheque Management & Cheque Printing Engine
 * Rule: Strictly < 300 lines.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import {
  executeChequeBounceTransaction,
  type ChequeBounceInput,
  type ChequeBounceResult
} from './chequeBounceHelper';
import type {
  ChequeBook,
  ChequeRegisterItem,
  ChequeStatus,
  ChequeLayoutCoordinates,
  ChequePrintConfig
} from './types';

export function createChequeBook(
  db: SqliteDatabase,
  input: {
    ledgerId: string;
    bookName?: string;
    seriesFrom: number;
    seriesTo: number;
    width?: number;
    context?: any;
  }
): ChequeBook {
  if (input.seriesTo < input.seriesFrom) {
    throw new Error('seriesTo must be greater than or equal to seriesFrom');
  }
  const id = `chqb_${crypto.randomUUID()}`;
  const width = input.width || 6;
  const now = new Date().toISOString();

  return withAudit<ChequeBook>({
    db,
    entityType: 'cheque_book',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      db.prepare(`
        INSERT INTO cheque_books (
          id, ledger_id, book_name, series_from, series_to, width,
          next_cheque_no, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
      `).run(
        id, input.ledgerId, input.bookName || null, input.seriesFrom,
        input.seriesTo, width, input.seriesFrom, now, now
      );

      return db.prepare('SELECT * FROM cheque_books WHERE id = ?').get(id) as ChequeBook;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function issueCheque(
  db: SqliteDatabase,
  input: {
    bankLedgerId: string;
    chequeBookId?: string | null;
    chequeNo: string;
    voucherId?: string | null;
    voucherEntryId?: string | null;
    date: string;
    payee: string;
    amountPaise: number;
    isPostDated?: boolean;
    context?: any;
  }
): ChequeRegisterItem {
  if (input.amountPaise <= 0) {
    throw new Error('Cheque amount must be greater than 0 paise.');
  }
  const id = `chq_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const isPostDated = input.isPostDated ? 1 : 0;

  return withAudit<ChequeRegisterItem>({
    db,
    entityType: 'cheque_register',
    entityId: id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      // Advance cheque book next_cheque_no if applicable
      if (input.chequeBookId) {
        const book = db.prepare('SELECT * FROM cheque_books WHERE id = ?').get(input.chequeBookId) as ChequeBook | undefined;
        if (book && book.status === 'active') {
          const next = book.next_cheque_no + 1;
          const status = next > book.series_to ? 'exhausted' : 'active';
          db.prepare('UPDATE cheque_books SET next_cheque_no = ?, status = ?, updated_at = ? WHERE id = ?')
            .run(next, status, now, input.chequeBookId);
        }
      }

      db.prepare(`
        INSERT INTO cheque_register (
          id, bank_ledger_id, cheque_book_id, cheque_no, voucher_id,
          voucher_entry_id, date, payee, amount_paise, status,
          is_post_dated, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', ?, ?, ?)
      `).run(
        id, input.bankLedgerId, input.chequeBookId || null, input.chequeNo,
        input.voucherId || null, input.voucherEntryId || null, input.date,
        input.payee, Math.round(input.amountPaise), isPostDated, now, now
      );

      return db.prepare('SELECT * FROM cheque_register WHERE id = ?').get(id) as ChequeRegisterItem;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function updateChequeStatus(
  db: SqliteDatabase,
  input: {
    chequeRegisterId: string;
    status: ChequeStatus;
    clearingDate?: string;
    bounceReason?: string;
    context?: any;
  }
): ChequeRegisterItem {
  const now = new Date().toISOString();

  return withAudit<ChequeRegisterItem>({
    db,
    entityType: 'cheque_register',
    entityId: input.chequeRegisterId,
    action: 'ALTER',
    loadBefore: () => db.prepare('SELECT * FROM cheque_register WHERE id = ?').get(input.chequeRegisterId),
    operation: () => {
      db.prepare(`
        UPDATE cheque_register SET
          status = ?, clearing_date = ?, bounce_reason = ?, updated_at = ?
        WHERE id = ?
      `).run(
        input.status, input.clearingDate || null, input.bounceReason || null,
        now, input.chequeRegisterId
      );

      return db.prepare('SELECT * FROM cheque_register WHERE id = ?').get(input.chequeRegisterId) as ChequeRegisterItem;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function handleChequeBounce(
  db: SqliteDatabase,
  input: ChequeBounceInput
): ChequeBounceResult {
  return executeChequeBounceTransaction(db, input, updateChequeStatus);
}

export function getChequeRegister(
  db: SqliteDatabase,
  filters: {
    bankLedgerId?: string;
    status?: ChequeStatus;
    isPostDated?: boolean;
    fromDate?: string;
    toDate?: string;
  }
): ChequeRegisterItem[] {
  let sql = 'SELECT * FROM cheque_register WHERE 1=1';
  const params: any[] = [];

  if (filters.bankLedgerId) {
    sql += ' AND bank_ledger_id = ?';
    params.push(filters.bankLedgerId);
  }
  if (filters.status) {
    sql += ' AND status = ?';
    params.push(filters.status);
  }
  if (filters.isPostDated !== undefined) {
    sql += ' AND is_post_dated = ?';
    params.push(filters.isPostDated ? 1 : 0);
  }
  if (filters.fromDate) {
    sql += ' AND date >= ?';
    params.push(filters.fromDate);
  }
  if (filters.toDate) {
    sql += ' AND date <= ?';
    params.push(filters.toDate);
  }

  sql += ' ORDER BY date DESC, cheque_no ASC';
  return db.prepare(sql).all(...params) as ChequeRegisterItem[];
}

export function saveChequePrintConfig(
  db: SqliteDatabase,
  input: {
    bankLedgerId: string;
    bankName: string;
    layout: ChequeLayoutCoordinates;
    context?: any;
  }
): ChequePrintConfig {
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT id FROM cheque_print_configs WHERE bank_ledger_id = ?').get(input.bankLedgerId) as { id: string } | undefined;
  const configId = existing ? existing.id : `cpc_${crypto.randomUUID()}`;

  return withAudit<ChequePrintConfig>({
    db,
    entityType: 'cheque_print_config',
    entityId: configId,
    action: 'SETTING',
    loadBefore: () => existing ? db.prepare('SELECT * FROM cheque_print_configs WHERE id = ?').get(configId) : null,
    operation: () => {
      if (existing) {
        db.prepare('UPDATE cheque_print_configs SET bank_name = ?, layout_json = ?, updated_at = ? WHERE id = ?')
          .run(input.bankName, JSON.stringify(input.layout), now, configId);
      } else {
        db.prepare(`
          INSERT INTO cheque_print_configs (id, bank_ledger_id, bank_name, layout_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(configId, input.bankLedgerId, input.bankName, JSON.stringify(input.layout), now, now);
      }
      return db.prepare('SELECT * FROM cheque_print_configs WHERE id = ?').get(configId) as ChequePrintConfig;
    },
    loadAfter: (res) => res,
    context: input.context
  });
}

export function getChequeBooks(db: SqliteDatabase, ledgerId?: string): ChequeBook[] {
  if (ledgerId) {
    return db.prepare('SELECT * FROM cheque_books WHERE ledger_id = ? ORDER BY created_at DESC').all(ledgerId) as ChequeBook[];
  }
  return db.prepare('SELECT * FROM cheque_books ORDER BY created_at DESC').all() as ChequeBook[];
}

export function getChequePrintConfig(db: SqliteDatabase, bankLedgerId: string): ChequePrintConfig | null {
  const row = db.prepare('SELECT * FROM cheque_print_configs WHERE bank_ledger_id = ?').get(bankLedgerId) as ChequePrintConfig | undefined;
  return row || null;
}
