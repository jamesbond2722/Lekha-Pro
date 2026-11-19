import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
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
      // 1. Double-Entry Validation: Total Dr == Total Cr (Rule 5)
      let totalDr = 0;
      let totalCr = 0;

      if (!input.entries || input.entries.length < 2) {
        throw new Error('A voucher must contain at least one Debit and one Credit entry.');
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

      // Check if updating an existing voucher: cancelled vouchers cannot be edited!
      const voucherId = input.id || `vch_${crypto.randomUUID()}`;
      const existing = db.prepare('SELECT is_cancelled, voucher_number FROM vouchers WHERE id = ?').get(voucherId) as { is_cancelled: number; voucher_number: string } | undefined;

      if (existing && existing.is_cancelled === 1) {
        throw new Error('Cancelled vouchers are immutable and cannot be edited.');
      }

      // 2. Assign Next Consecutive Voucher Number (No Gaps)
      let assignedNumber = input.voucherNumber;
      if (!assignedNumber) {
        // Query voucher type
        let vType = db.prepare(
          'SELECT * FROM voucher_types WHERE id = ? OR name = ?'
        ).get(input.voucherTypeId, input.voucherType) as {
          id: string;
          prefix: string | null;
          suffix: string | null;
          next_number: number;
        } | undefined;

        if (!vType) {
          // Auto-create voucher type if missing
          const newTypeId = input.voucherTypeId || `vtype_${input.voucherType.toLowerCase()}`;
          db.prepare(`
            INSERT INTO voucher_types (id, name, category, numbering_method, next_number, is_default)
            VALUES (?, ?, ?, 'Auto', 1, 1)
          `).run(newTypeId, input.voucherType, input.voucherType);

          vType = { id: newTypeId, prefix: `${input.voucherType.slice(0, 4).toUpperCase()}/`, suffix: null, next_number: 1 };
        }

        const num = vType.next_number || 1;
        const prefix = vType.prefix || '';
        const suffix = vType.suffix || '';
        assignedNumber = `${prefix}${String(num).padStart(3, '0')}${suffix}`;

        // Increment next_number atomically
        db.prepare('UPDATE voucher_types SET next_number = next_number + 1 WHERE id = ?').run(vType.id);
      }

      // 3. Insert or Update Voucher Header
      const totalPaise = Math.round(input.totalPaise || totalDr);
      const subtotalPaise = Math.round(input.subtotalPaise || totalPaise);

      if (existing) {
        // Clean up previous entries & movements for update
        db.prepare('DELETE FROM voucher_entries WHERE voucher_id = ?').run(voucherId);
        db.prepare('DELETE FROM stock_movements WHERE voucher_id = ?').run(voucherId);

        db.prepare(`
          UPDATE vouchers SET
            voucher_type_id = @voucher_type_id, voucher_type = @voucher_type,
            date = @date, reference_no = @reference_no, reference_date = @reference_date,
            party_ledger_id = @party_ledger_id, is_interstate = @is_interstate,
            narration = @narration, subtotal_paise = @subtotal_paise,
            cgst_paise = @cgst_paise, sgst_paise = @sgst_paise, igst_paise = @igst_paise,
            round_off_paise = @round_off_paise, total_paise = @total_paise,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = @id
        `).run({
          id: voucherId,
          voucher_type_id: input.voucherTypeId,
          voucher_type: input.voucherType,
          date: input.date,
          reference_no: input.referenceNo ?? null,
          reference_date: input.referenceDate ?? null,
          party_ledger_id: input.partyLedgerId ?? null,
          is_interstate: input.isInterState ? 1 : 0,
          narration: input.narration ?? null,
          subtotal_paise: subtotalPaise,
          cgst_paise: Math.round(input.cgstPaise || 0),
          sgst_paise: Math.round(input.sgstPaise || 0),
          igst_paise: Math.round(input.igstPaise || 0),
          round_off_paise: Math.round(input.roundOffPaise || 0),
          total_paise: totalPaise
        });
      } else {
        db.prepare(`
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
        `).run({
          id: voucherId,
          voucher_type_id: input.voucherTypeId,
          voucher_type: input.voucherType,
          voucher_number: assignedNumber,
          date: input.date,
          reference_no: input.referenceNo ?? null,
          reference_date: input.referenceDate ?? null,
          party_ledger_id: input.partyLedgerId ?? null,
          is_interstate: input.isInterState ? 1 : 0,
          narration: input.narration ?? null,
          subtotal_paise: subtotalPaise,
          cgst_paise: Math.round(input.cgstPaise || 0),
          sgst_paise: Math.round(input.sgstPaise || 0),
          igst_paise: Math.round(input.igstPaise || 0),
          round_off_paise: Math.round(input.roundOffPaise || 0),
          total_paise: totalPaise
        });
      }

      // Insert double-entry line items
      const insertEntryStmt = db.prepare(`
        INSERT INTO voucher_entries (
          id, voucher_id, entry_index, ledger_id, type, amount_paise, narration
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      input.entries.forEach((entry, idx) => {
        const entryId = entry.id || `ve_${crypto.randomUUID()}`;
        insertEntryStmt.run(
          entryId,
          voucherId,
          idx,
          entry.ledgerId,
          entry.type,
          Math.round(entry.amountPaise),
          entry.narration ?? null
        );
      });

      // 4. If Inventory Voucher, Insert Stock Movements
      if (input.stockMovements && input.stockMovements.length > 0) {
        const insertMovementStmt = db.prepare(`
          INSERT INTO stock_movements (
            id, voucher_id, voucher_entry_index, item_id, godown_id,
            movement_type, qty_milli, rate_paise, amount_paise,
            discount_percent, gst_rate_percent, cgst_paise, sgst_paise,
            igst_paise, total_paise
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        input.stockMovements.forEach((sm, idx) => {
          const smId = sm.id || `sm_${crypto.randomUUID()}`;
          insertMovementStmt.run(
            smId,
            voucherId,
            idx,
            sm.itemId,
            sm.godownId ?? null,
            sm.movementType,
            Math.round(sm.qtyMilli),
            Math.round(sm.ratePaise),
            Math.round(sm.amountPaise),
            sm.discountPercent || 0,
            sm.gstRatePercent || 0,
            Math.round(sm.cgstPaise || 0),
            Math.round(sm.sgstPaise || 0),
            Math.round(sm.igstPaise || 0),
            Math.round(sm.totalPaise || sm.amountPaise)
          );
        });
      }

      // 5. Append Audit Log Entry (Rule 9)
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

      return {
        success: true,
        voucherId,
        voucherNumber: assignedNumber
      };
    });

    return postTransaction();
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || String(err)
    };
  }
}

export function cancelVoucher(
  db: SqliteDatabase,
  voucherId: string,
  reason: string,
  performedBy?: string
): CancelVoucherResult {
  try {
    const cancelTx = db.transaction(() => {
      const vch = db.prepare('SELECT id, voucher_number, is_cancelled FROM vouchers WHERE id = ?').get(voucherId) as {
        id: string;
        voucher_number: string;
        is_cancelled: number;
      } | undefined;

      if (!vch) {
        throw new Error(`Voucher "${voucherId}" not found.`);
      }

      if (vch.is_cancelled === 1) {
        throw new Error(`Voucher "${vch.voucher_number}" is already cancelled.`);
      }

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
