import type { SqliteDatabase } from '../../db/types';
import type { DayBookReport, DayBookEntryItem } from './types';

export interface DayBookFilter {
  fromDate?: string;
  toDate?: string;
  voucherType?: string;
}

export function generateDayBookReport(
  db: SqliteDatabase,
  filter?: DayBookFilter
): DayBookReport {
  let query = 'SELECT * FROM vouchers WHERE 1=1';
  const params: any[] = [];

  if (filter?.fromDate) {
    query += ' AND date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    query += ' AND date <= ?';
    params.push(filter.toDate);
  }
  if (filter?.voucherType) {
    query += ' AND voucher_type = ?';
    params.push(filter.voucherType);
  }

  query += ' ORDER BY date DESC, voucher_number DESC';

  const vouchers = db.prepare(query).all(...params) as any[];

  const entriesStmt = db.prepare(`
    SELECT ve.*, l.name as ledger_name
    FROM voucher_entries ve
    LEFT JOIN ledgers l ON ve.ledger_id = l.id
    WHERE ve.voucher_id = ?
    ORDER BY ve.entry_index ASC
  `);

  const partyNameStmt = db.prepare('SELECT name FROM ledgers WHERE id = ?');

  let totalDebitPaise = 0;
  let totalCreditPaise = 0;

  const items: DayBookEntryItem[] = vouchers.map((v) => {
    const rawEntries = entriesStmt.all(v.id) as any[];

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

    let partyName = 'Direct';
    if (v.party_ledger_id) {
      const partyRow = partyNameStmt.get(v.party_ledger_id) as any;
      if (partyRow) partyName = partyRow.name;
    } else if (entries.length > 0) {
      partyName = entries[0].ledgerName;
    }

    if (!v.is_cancelled) {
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
