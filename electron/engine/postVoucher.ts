import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { assertVoucherNotLocked } from './lockDates';
import { allocateNextVoucherNumber } from './voucherSeries';
import { getVoucherTypeConfig } from './vouchers/voucherMatrix';
import {
  insertVoucherHeader,
  insertVoucherEntriesAndDimensions,
  insertVoucherStockMovements
} from './vouchers/voucherInserters';
import type { 
  PostVoucherInput, 
  PostVoucherResult, 
  CancelVoucherResult 
} from './types';

export function postVoucher(
  db: SqliteDatabase,
  input: PostVoucherInput
): PostVoucherResult {
  try {
    const postTransaction = db.transaction(() => {
      const vTypeConfig = getVoucherTypeConfig(input.voucherType);

      // 1. Double-Entry Validation: Total Dr == Total Cr (Rule 5)
      // Only enforced if voucher affects accounts
      let totalDr = 0;
      let totalCr = 0;

      if (vTypeConfig.affects_accounts && !input.isOptional) {
        if (!input.entries || input.entries.length < 2) {
          throw new Error('A voucher affecting accounts must contain at least one Debit and one Credit entry.');
        }

        for (const entry of input.entries) {
          const amt = Math.round(entry.amountPaise || 0);
          if (amt <= 0) {
            throw new Error('Voucher entry amount must be a positive integer in paise.');
          }
          if (entry.type === 'Dr') {
            totalDr += amt;
          } else if (entry.type === 'Cr') {
            totalCr += amt;
          } else {
            throw new Error(`Invalid entry type "${entry.type}". Must be "Dr" or "Cr".`);
          }
        }

        if (totalDr !== totalCr) {
          throw new Error(
            `Double-entry balance check failed: Total Debit (${totalDr} paise) != Total Credit (${totalCr} paise). Difference: ${Math.abs(totalDr - totalCr)} paise.`
          );
        }
      }

      // Check if updating an existing voucher: cancelled vouchers cannot be edited!
      const voucherId = input.id || `vch_${crypto.randomUUID()}`;
      const existing = db.prepare('SELECT is_cancelled, voucher_number FROM vouchers WHERE id = ?').get(voucherId) as { is_cancelled: number; voucher_number: string } | undefined;

      if (existing && existing.is_cancelled === 1) {
        throw new Error('Cancelled vouchers are immutable and cannot be edited.');
      }

      // Period Lock Date Enforcement (Task 6.6)
      assertVoucherNotLocked(db, {
        voucherDate: input.date,
        voucherTypeId: input.voucherTypeId,
        voucherId,
        overridePassword: input.overridePassword,
        overrideReason: input.overrideReason,
        userId: input.performedBy
      });

      // Ensure voucher_type exists in voucher_types table
      let vType = db.prepare('SELECT * FROM voucher_types WHERE id = ? OR name = ?').get(input.voucherTypeId ?? null, input.voucherType) as any;
      if (!vType) {
        const newTypeId = input.voucherTypeId || `vtype_${input.voucherType.toLowerCase().replace(/\s+/g, '_')}`;
        db.prepare(`
          INSERT INTO voucher_types (id, name, category, numbering_method, next_number, is_default, affects_stock, affects_accounts, is_order)
          VALUES (?, ?, ?, 'Auto', 1, 1, ?, ?, ?)
        `).run(
          newTypeId, input.voucherType, vTypeConfig.category,
          vTypeConfig.affects_stock ? 1 : 0, vTypeConfig.affects_accounts ? 1 : 0, vTypeConfig.is_order ? 1 : 0
        );
        vType = { id: newTypeId };
      }

      // Allocate sequential voucher number from series
      let allocatedSeriesId = input.seriesId || null;
      let assignedNumber = input.voucherNumber;

      if (existing) {
        assignedNumber = existing.voucher_number;
      } else {
        const alloc = allocateNextVoucherNumber(db, {
          voucherType: input.voucherType,
          voucherDate: input.date,
          seriesId: input.seriesId,
          requestedNumber: input.voucherNumber
        });
        assignedNumber = alloc.voucherNumber;
        allocatedSeriesId = alloc.seriesId;
      }

      // Insert header, charges, entries, dimensions & stock movements
      const totalPaise = insertVoucherHeader(db, input, voucherId, assignedNumber, vTypeConfig, !!existing, vType.id, totalDr);
      insertVoucherEntriesAndDimensions(db, voucherId, input.date, input);
      insertVoucherStockMovements(db, voucherId, input.date, input);

      // Append Audit Log Entry (Rule 9)
      const auditId = `audit_${crypto.randomUUID()}`;
      db.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
        VALUES (?, 'voucher', ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        auditId,
        voucherId,
        existing ? 'update' : 'create',
        JSON.stringify({
          voucherNumber: assignedNumber,
          voucherType: input.voucherType,
          totalPaise,
          date: input.date
        }),
        input.performedBy || 'User'
      );

      // Update FTS5 Search Index (Task 6.13)
      try {
        db.prepare('DELETE FROM search_index WHERE ref_id = ?').run(voucherId);
        db.prepare(`
          INSERT INTO search_index (kind, ref_id, title, subtitle, search_text)
          VALUES ('voucher', ?, ?, ?, ?)
        `).run(
          voucherId,
          assignedNumber,
          `${input.voucherType} • ${input.date}`,
          `${assignedNumber} ${input.voucherType} ${input.narration || ''} ${input.referenceNo || ''}`
        );
      } catch {}

      return {
        success: true,
        voucherId,
        voucherNumber: assignedNumber
      };
    });

    return postTransaction();
  } catch (error: any) {
    return {
      success: false,
      error: error?.message || 'Failed to post voucher'
    };
  }
}

export function cancelVoucher(
  db: SqliteDatabase,
  voucherId: string,
  cancelledReason: string,
  performedBy?: string
): CancelVoucherResult {
  try {
    const cancelTx = db.transaction(() => {
      const voucher = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(voucherId) as any;
      if (!voucher) throw new Error(`Voucher with ID ${voucherId} not found.`);
      if (voucher.is_cancelled === 1) throw new Error('Voucher is already cancelled.');

      assertVoucherNotLocked(db, {
        voucherDate: voucher.date,
        voucherTypeId: voucher.voucher_type_id,
        voucherId,
        userId: performedBy
      });

      const now = new Date().toISOString();
      db.prepare(`
        UPDATE vouchers SET is_cancelled = 1, cancelled_at = ?, cancelled_reason = ?, updated_at = ? WHERE id = ?
      `).run(now, cancelledReason, now, voucherId);

      const auditId = `audit_${crypto.randomUUID()}`;
      db.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
        VALUES (?, 'voucher', ?, 'cancel', ?, ?, CURRENT_TIMESTAMP)
      `).run(
        auditId,
        voucherId,
        JSON.stringify({ reason: cancelledReason, cancelledAt: now, originalNumber: voucher.voucher_number }),
        performedBy || 'User'
      );

      return { success: true, voucherId };
    });

    return cancelTx();
  } catch (err: any) {
    return { success: false, error: err?.message || 'Failed to cancel voucher' };
  }
}
