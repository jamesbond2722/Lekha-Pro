import type { SqliteDatabase, VoucherRecord, VoucherEntryRecord } from '../types';
import { withAudit } from '../../engine/audit/withAudit';
import { assertVoucherNotLocked } from '../../engine/lockDates';

export interface CompleteVoucherRecord extends VoucherRecord {
  entries: VoucherEntryRecord[];
}

export function getAllVouchersQuery(db: SqliteDatabase): VoucherRecord[] {
  return db.prepare('SELECT * FROM vouchers ORDER BY date DESC, created_at DESC').all() as VoucherRecord[];
}

export function getVoucherByIdQuery(db: SqliteDatabase, id: string): CompleteVoucherRecord | null {
  const vch = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id) as VoucherRecord | undefined;
  if (!vch) return null;

  const entries = db.prepare(
    'SELECT * FROM voucher_entries WHERE voucher_id = ? ORDER BY entry_index ASC'
  ).all(id) as VoucherEntryRecord[];

  return { ...vch, entries };
}

export function insertVoucherQuery(
  db: SqliteDatabase,
  voucher: VoucherRecord,
  entries: Omit<VoucherEntryRecord, 'voucher_id'>[]
): CompleteVoucherRecord {
  // Enforce double-entry balance check: Total Dr == Total Cr (Rule 5)
  let totalDr = 0;
  let totalCr = 0;
  for (const e of entries) {
    const amt = Math.round(e.amount_paise || 0);
    if (e.type === 'Dr') totalDr += amt;
    else totalCr += amt;
  }

  if (totalDr !== totalCr || totalDr <= 0) {
    throw new Error(`Double-entry balance check failed: Total Dr (${totalDr}) != Total Cr (${totalCr})`);
  }

  // Period Lock Date Enforcement (Task 6.6)
  assertVoucherNotLocked(db, {
    voucherDate: voucher.date,
    voucherTypeId: voucher.voucher_type_id,
    voucherId: voucher.id,
    overridePassword: (voucher as any).override_password,
    overrideReason: (voucher as any).override_reason
  });

  return withAudit({
    db,
    entityType: 'voucher',
    entityId: voucher.id,
    action: 'CREATE',
    loadBefore: () => null,
    operation: () => {
      const vchStmt = db.prepare(`
        INSERT INTO vouchers (
          id, voucher_type_id, voucher_type, voucher_number, date,
          reference_no, reference_date, party_ledger_id, is_interstate,
          narration, subtotal_paise, cgst_paise, sgst_paise, igst_paise,
          round_off_paise, total_paise, is_cancelled, created_at, updated_at
        ) VALUES (
          @id, @voucher_type_id, @voucher_type, @voucher_number, @date,
          @reference_no, @reference_date, @party_ledger_id, @is_interstate,
          @narration, @subtotal_paise, @cgst_paise, @sgst_paise, @igst_paise,
          @round_off_paise, @total_paise, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        )
      `);

      const entryStmt = db.prepare(`
        INSERT INTO voucher_entries (
          id, voucher_id, entry_index, ledger_id, type, amount_paise, narration, voucher_date
        ) VALUES (
          @id, @voucher_id, @entry_index, @ledger_id, @type, @amount_paise, @narration, @voucher_date
        )
      `);

      vchStmt.run({
        id: voucher.id,
        voucher_type_id: voucher.voucher_type_id,
        voucher_type: voucher.voucher_type,
        voucher_number: voucher.voucher_number,
        date: voucher.date,
        reference_no: voucher.reference_no ?? null,
        reference_date: voucher.reference_date ?? null,
        party_ledger_id: voucher.party_ledger_id ?? null,
        is_interstate: voucher.is_interstate ? 1 : 0,
        narration: voucher.narration ?? null,
        subtotal_paise: Math.round(voucher.subtotal_paise || 0),
        cgst_paise: Math.round(voucher.cgst_paise || 0),
        sgst_paise: Math.round(voucher.sgst_paise || 0),
        igst_paise: Math.round(voucher.igst_paise || 0),
        round_off_paise: Math.round(voucher.round_off_paise || 0),
        total_paise: Math.round(voucher.total_paise || totalDr)
      });

      entries.forEach((entry, idx) => {
        entryStmt.run({
          id: entry.id,
          voucher_id: voucher.id,
          entry_index: idx,
          ledger_id: entry.ledger_id,
          type: entry.type,
          amount_paise: Math.round(entry.amount_paise),
          narration: entry.narration ?? null,
          voucher_date: voucher.date
        });
      });

      return getVoucherByIdQuery(db, voucher.id)!;
    },
    loadAfter: (vch) => vch,
    context: { reason: 'Voucher posted' }
  });
}

export function cancelVoucherQuery(
  db: SqliteDatabase,
  id: string,
  reason: string
): CompleteVoucherRecord {
  const existing = getVoucherByIdQuery(db, id);
  if (!existing) {
    throw new Error(`Voucher with id ${id} not found`);
  }

  // Period Lock Date Enforcement (Task 6.6)
  assertVoucherNotLocked(db, {
    voucherDate: existing.date,
    voucherTypeId: existing.voucher_type_id,
    voucherId: id,
    overrideReason: reason
  });

  return withAudit({
    db,
    entityType: 'voucher',
    entityId: id,
    action: 'CANCEL',
    loadBefore: () => existing,
    operation: () => {
      // Soft delete (Rule 6: Never physically delete posted vouchers)
      db.prepare(`
        UPDATE vouchers SET
          is_cancelled = 1,
          cancelled_at = CURRENT_TIMESTAMP,
          cancelled_reason = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(reason, id);

      return getVoucherByIdQuery(db, id)!;
    },
    loadAfter: (vch) => vch,
    context: { reason }
  });
}
