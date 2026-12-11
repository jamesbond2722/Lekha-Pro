import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';

export interface PostDatedVoucherRow {
  id: string;
  voucher_number: string;
  voucher_type: string;
  date: string;
  party_name: string | null;
  total_paise: number;
  narration: string | null;
  is_post_dated: number;
  is_optional: number;
}

export function listPostDatedVouchers(db: SqliteDatabase): PostDatedVoucherRow[] {
  return db.prepare(`
    SELECT v.id, v.voucher_number, v.voucher_type, v.date,
           COALESCE(pl.name, (SELECT l.name FROM voucher_entries ve JOIN ledgers l ON l.id = ve.ledger_id WHERE ve.voucher_id = v.id LIMIT 1)) AS party_name,
           v.total_paise, v.narration, v.is_post_dated, v.is_optional
    FROM vouchers v
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    WHERE v.is_post_dated = 1 AND v.is_cancelled = 0
    ORDER BY v.date ASC, v.created_at ASC
  `).all() as PostDatedVoucherRow[];
}

export function regularizePostDatedVoucher(
  db: SqliteDatabase,
  voucherId: string,
  userId = 'User'
): PostDatedVoucherRow | null {
  const existing = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucherId) as any;
  if (!existing) throw new Error(`Voucher ${voucherId} not found.`);
  if (existing.is_cancelled === 1) throw new Error('Cannot regularize a cancelled voucher.');

  return withAudit<PostDatedVoucherRow | null>({
    db,
    entityType: 'voucher',
    entityId: voucherId,
    action: 'ALTER',
    loadBefore: () => existing,
    operation: () => {
      db.prepare(`
        UPDATE vouchers
        SET is_post_dated = 0, is_optional = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(voucherId);

      db.prepare(`
        UPDATE cheque_register
        SET is_post_dated = 0, updated_at = CURRENT_TIMESTAMP
        WHERE voucher_id = ?
      `).run(voucherId);

      return db.prepare(`
        SELECT id, voucher_number, voucher_type, date, total_paise, narration, is_post_dated, is_optional
        FROM vouchers WHERE id = ?
      `).get(voucherId) as PostDatedVoucherRow;
    },
    loadAfter: (res) => res,
    context: { userId, reason: 'Regularized Post-Dated Voucher into regular books' }
  });
}

export function autoRegisterVoucherCheque(
  db: SqliteDatabase,
  opts: {
    voucherId: string;
    voucherDate: string;
    chequeNo?: string;
    isPostDated?: boolean;
    entries: Array<{ id?: string; ledgerId: string; amountPaise: number }>;
  }
): void {
  const chqNo = opts.chequeNo?.trim();
  if (!chqNo) return;

  const groups = db.prepare('SELECT id, name, parent_group_id, fs_line_code FROM account_groups').all() as Array<{
    id: string;
    name: string;
    parent_group_id: string | null;
    fs_line_code: string | null;
  }>;
  const gMap = new Map(groups.map((g) => [g.id, g]));
  const isUnderBankGroup = (groupId: string | null): boolean => {
    const seen = new Set<string>();
    let cur = groupId;
    while (cur && !seen.has(cur)) {
      seen.add(cur);
      const g = gMap.get(cur);
      if (!g) break;
      const gn = g.name.toLowerCase();
      if (gn.includes('bank') || g.fs_line_code === 'BANK') return true;
      cur = g.parent_group_id;
    }
    return false;
  };

  db.prepare('DELETE FROM cheque_register WHERE voucher_id = ?').run(opts.voucherId);
  const bankEntry = opts.entries.find((e) => {
    const row = db
      .prepare('SELECT id, group_id, is_bank_or_cash FROM ledgers WHERE id = ?')
      .get(e.ledgerId) as { id: string; group_id: string | null; is_bank_or_cash: number } | undefined;
    return row && isUnderBankGroup(row.group_id);
  });
  if (!bankEntry) return;

  const other = opts.entries.find((e) => e.ledgerId !== bankEntry.ledgerId);
  const payeeRow = other
    ? (db.prepare('SELECT name FROM ledgers WHERE id = ?').get(other.ledgerId) as any)
    : null;
  const now = new Date().toISOString();
  const id = `chq_${opts.voucherId.slice(0, 12)}_${chqNo}`;
  db.prepare(`
    INSERT INTO cheque_register (
      id, bank_ledger_id, cheque_no, voucher_id, date, payee, amount_paise,
      status, is_post_dated, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'issued', ?, ?, ?)
  `).run(
    id,
    bankEntry.ledgerId,
    chqNo,
    opts.voucherId,
    opts.voucherDate,
    payeeRow?.name || 'Cheque Transaction',
    Math.round(bankEntry.amountPaise),
    opts.isPostDated ? 1 : 0,
    now,
    now
  );
}
