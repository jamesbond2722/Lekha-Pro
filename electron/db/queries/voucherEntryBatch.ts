import type { SqliteDatabase, VoucherEntryRecord, VoucherRecord } from '../types';

export interface CompleteVoucherBatchRecord extends VoucherRecord {
  entries: VoucherEntryRecord[];
}

export function batchAttachVoucherEntries(
  db: SqliteDatabase,
  items: VoucherRecord[]
): CompleteVoucherBatchRecord[] {
  const entriesByVoucher = new Map<string, VoucherEntryRecord[]>();
  for (let i = 0; i < items.length; i += 400) {
    const batch = items.slice(i, i + 400).map((v) => v.id);
    const placeholders = batch.map(() => '?').join(',');
    const batchEntries = db
      .prepare(`SELECT * FROM voucher_entries WHERE voucher_id IN (${placeholders}) ORDER BY entry_index ASC`)
      .all(...batch) as VoucherEntryRecord[];
    for (const ent of batchEntries) {
      const list = entriesByVoucher.get(ent.voucher_id);
      if (list) list.push(ent);
      else entriesByVoucher.set(ent.voucher_id, [ent]);
    }
  }
  return items.map((vch) => ({ ...vch, entries: entriesByVoucher.get(vch.id) || [] }));
}
