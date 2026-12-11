import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { withAudit } from './audit/withAudit';
import { assertVoucherNotLocked } from './lockDates';
import type { CancelVoucherResult } from './types';

export function hasEditLogTable(db: SqliteDatabase): boolean {
  try {
    return Boolean(
      db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'audit_edit_log'").get()
    );
  } catch {
    return false;
  }
}

export function loadVoucherAuditSnapshot(db: SqliteDatabase, voucherId: string): Record<string, any> | null {
  const header = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucherId) as Record<string, any> | undefined;
  if (!header) return null;

  const entries = db
    .prepare('SELECT id, entry_index, ledger_id, type, amount_paise, narration FROM voucher_entries WHERE voucher_id = ? ORDER BY entry_index ASC')
    .all(voucherId);
  const stockMovements = db
    .prepare('SELECT id, item_id, godown_id, movement_type, qty_milli, rate_paise, amount_paise, total_paise FROM stock_movements WHERE voucher_id = ? ORDER BY voucher_entry_index ASC')
    .all(voucherId);
  const billReferences = db
    .prepare('SELECT id, ledger_id, ref_type, ref_name, amount_paise, type, due_date FROM bill_references WHERE voucher_id = ? ORDER BY rowid ASC')
    .all(voucherId);

  return { ...header, entries, stockMovements, billReferences };
}

export function cancelVoucher(
  db: SqliteDatabase,
  voucherId: string,
  reason: string,
  performedBy?: string,
  overridePassword?: string
): CancelVoucherResult {
  try {
    const runCancel = () => {
      const vch = db.prepare(
        'SELECT id, voucher_number, date, voucher_type_id, voucher_type, is_cancelled FROM vouchers WHERE id = ?'
      ).get(voucherId) as {
        id: string;
        voucher_number: string;
        date: string;
        voucher_type_id: string;
        voucher_type: string;
        is_cancelled: number;
      } | undefined;

      if (!vch) {
        throw new Error(`Voucher "${voucherId}" not found.`);
      }
      if (vch.is_cancelled === 1) {
        throw new Error(`Voucher "${vch.voucher_number}" is already cancelled.`);
      }

      assertVoucherNotLocked(db, {
        voucherDate: vch.date,
        voucherTypeId: vch.voucher_type_id,
        voucherType: vch.voucher_type,
        voucherId,
        overridePassword,
        overrideReason: reason,
        userId: performedBy
      });

      const performUpdate = () => {
        const now = new Date().toISOString();
        db.prepare(`
          UPDATE vouchers SET
            is_cancelled = 1,
            cancelled_at = CURRENT_TIMESTAMP,
            cancelled_reason = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(reason, voucherId);

        try {
          db.prepare('UPDATE tds_deductions SET is_cancelled = 1 WHERE voucher_id = ? AND is_cancelled = 0').run(voucherId);
        } catch {
          // Optional statutory table in older fixtures
        }

        const auditId = `audit_${crypto.randomUUID()}`;
        db.prepare(`
          INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
          VALUES (?, 'voucher', ?, 'cancel', ?, ?, CURRENT_TIMESTAMP)
        `).run(
          auditId,
          voucherId,
          JSON.stringify({ reason, cancelledAt: now, voucherNumber: vch.voucher_number }),
          performedBy || 'User'
        );
        return { success: true, voucherId };
      };

      if (hasEditLogTable(db)) {
        return withAudit({
          db,
          entityType: 'voucher',
          entityId: voucherId,
          action: 'CANCEL',
          loadBefore: () => loadVoucherAuditSnapshot(db, voucherId),
          operation: performUpdate,
          loadAfter: () => loadVoucherAuditSnapshot(db, voucherId),
          context: {
            userId: performedBy || 'User',
            reason: reason || `Cancelled ${vch.voucher_type} #${vch.voucher_number}`
          }
        });
      }
      return db.transaction(performUpdate)();
    };

    return runCancel();
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || String(err)
    };
  }
}
