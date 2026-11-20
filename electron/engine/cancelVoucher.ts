import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { assertVoucherNotLocked } from './lockDates';
import type { CancelVoucherResult } from './types';

export function cancelVoucher(
  db: SqliteDatabase,
  voucherId: string,
  reason: string,
  performedBy?: string,
  overridePassword?: string
): CancelVoucherResult {
  try {
    const cancelTx = db.transaction(() => {
      const vch = db.prepare(
        'SELECT id, voucher_number, date, voucher_type_id, is_cancelled FROM vouchers WHERE id = ?'
      ).get(voucherId) as {
        id: string;
        voucher_number: string;
        date: string;
        voucher_type_id: string;
        is_cancelled: number;
      } | undefined;

      if (!vch) {
        throw new Error(`Voucher "${voucherId}" not found.`);
      }

      if (vch.is_cancelled === 1) {
        throw new Error(`Voucher "${vch.voucher_number}" is already cancelled.`);
      }

      // Period Lock Date Enforcement (Task 6.6)
      assertVoucherNotLocked(db, {
        voucherDate: vch.date,
        voucherTypeId: vch.voucher_type_id,
        voucherId,
        overridePassword,
        overrideReason: reason,
        userId: performedBy
      });

      // Mark cancelled (Rule 6: Never physically delete posted vouchers)
      db.prepare(`
        UPDATE vouchers SET
          is_cancelled = 1,
          cancelled_at = CURRENT_TIMESTAMP,
          cancelled_reason = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(reason, voucherId);

      // Write reversing audit log row
      const auditId = `audit_${crypto.randomUUID()}`;
      db.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
        VALUES (?, 'voucher', ?, 'cancel', ?, ?, CURRENT_TIMESTAMP)
      `).run(
        auditId,
        voucherId,
        JSON.stringify({ reason, voucherNumber: vch.voucher_number }),
        performedBy || 'User'
      );

      return {
        success: true,
        voucherId
      };
    });

    return cancelTx();
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || String(err)
    };
  }
}
