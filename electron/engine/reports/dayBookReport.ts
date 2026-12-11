import type { SqliteDatabase } from '../../db/types';
import type { DayBookReport, DayBookEntryItem } from './types';

export interface DayBookFilter {
  fromDate?: string;
  toDate?: string;
  voucherType?: string;
  includeNonAccounting?: boolean;
  sortOrder?: 'date_asc' | 'date_desc';
  limit?: number;
}

export const NON_ACCOUNTING_DAYBOOK_TYPES = [
  'Memorandum',
  'Reversing Journal',
  'Optional',
  'Sales Order',
  'Purchase Order',
  'Quotation',
  'Proforma Invoice'
] as const;

const SQLITE_IN_BATCH = 400;

export function generateDayBookReport(
  db: SqliteDatabase,
  filter?: DayBookFilter
): DayBookReport {
  let query = `
    SELECT v.*, pl.name as explicit_party_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (filter?.fromDate) {
    query += ' AND v.date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    query += ' AND v.date <= ?';
    params.push(filter.toDate);
  }
  if (filter?.voucherType) {
    query += ' AND v.voucher_type = ?';
    params.push(filter.voucherType);
  } else if (!filter?.includeNonAccounting) {
    const ph = NON_ACCOUNTING_DAYBOOK_TYPES.map(() => '?').join(',');
    query += ` AND COALESCE(v.is_optional, 0) = 0 AND v.voucher_type NOT IN (${ph})`;
    params.push(...NON_ACCOUNTING_DAYBOOK_TYPES);
  }

  const dir = filter?.sortOrder === 'date_desc' ? 'DESC' : 'ASC';
  query += ` ORDER BY v.date ${dir}, v.voucher_number ${dir}, v.id ${dir}`;
  if (filter?.limit && filter.limit > 0) {
    query += ' LIMIT ?';
    params.push(Math.trunc(filter.limit));
  }

  const vouchers = db.prepare(query).all(...params) as any[];
  const entriesByVoucher = new Map<string, any[]>();

  for (let i = 0; i < vouchers.length; i += SQLITE_IN_BATCH) {
    const slice = vouchers.slice(i, i + SQLITE_IN_BATCH);
    const ids = slice.map((v) => v.id);
    const placeholders = ids.map(() => '?').join(',');
    const batchRows = db
      .prepare(
        `SELECT ve.*, l.name as ledger_name
         FROM voucher_entries ve
         LEFT JOIN ledgers l ON ve.ledger_id = l.id
         WHERE ve.voucher_id IN (${placeholders})
         ORDER BY ve.entry_index ASC`
      )
      .all(...ids) as any[];

    for (const row of batchRows) {
      const list = entriesByVoucher.get(row.voucher_id);
      if (list) list.push(row);
      else entriesByVoucher.set(row.voucher_id, [row]);
    }
  }

  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  const items: DayBookEntryItem[] = vouchers.map((v) => {
    const rawEntries = entriesByVoucher.get(v.id) || [];
    let debitPaise = 0;
    let creditPaise = 0;

    const entries = rawEntries.map((e) => {
      const amt = e.amount_paise;
      if (e.type === 'Dr') debitPaise += amt;
      else creditPaise += amt;

      return {
        ledgerId: e.ledger_id,
        ledgerName: e.ledger_name || 'Unknown Ledger',
        type: e.type,
        amountPaise: amt
      };
    });

    const partyName = v.explicit_party_name || (entries.length > 0 ? entries[0].ledgerName : 'Direct');

    if (!v.isCancelled && v.is_cancelled !== 1) {
      totalDebitPaise += debitPaise;
      totalCreditPaise += creditPaise;
    }

    return {
      id: v.id,
      voucherNumber: v.voucher_number,
      voucherType: v.voucher_type,
      date: v.date,
      partyName,
      narration: v.narration,
      debitPaise,
      creditPaise,
      isCancelled: v.is_cancelled === 1,
      entries
    };
  });

  return {
    items,
    totalDebitPaise,
    totalCreditPaise,
    count: items.length
  };
}
