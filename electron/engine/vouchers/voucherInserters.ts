import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import type { PostVoucherInput } from '../types';
import { VoucherTypeConfig } from './voucherMatrix';
import { recordVoucherCharges } from './voucherChargesEngine';
import { recordBillReferences } from './billTrackingEngine';
import { recordEntryCostCentres } from './costCentreEngine';

export function insertVoucherHeader(
  db: SqliteDatabase,
  input: PostVoucherInput,
  voucherId: string,
  assignedNumber: string,
  cfg: VoucherTypeConfig,
  isExisting: boolean,
  resolvedVTypeId?: string,
  fallbackTotalPaise?: number
): number {
  const isInterState = input.isInterState ? 1 : 0;
  const isOpt = (input.isOptional || cfg.is_optional || !cfg.affects_accounts) ? 1 : 0;
  const subtotalPaise = Math.round(input.subtotalPaise || 0);
  const cgstPaise = Math.round(input.cgstPaise || 0);
  const sgstPaise = Math.round(input.sgstPaise || 0);
  const igstPaise = Math.round(input.igstPaise || 0);
  const roundOffPaise = Math.round(input.roundOffPaise || 0);
  const calculatedPaise = subtotalPaise + cgstPaise + sgstPaise + igstPaise + roundOffPaise;
  const totalPaise = Math.round(
    input.totalPaise !== undefined && input.totalPaise !== null
      ? input.totalPaise
      : (calculatedPaise || fallbackTotalPaise || 0)
  );

  const typeId = resolvedVTypeId || input.voucherTypeId || `vtype_${input.voucherType.toLowerCase().replace(/\s+/g, '_')}`;

  if (isExisting) {
    db.prepare(`
      UPDATE vouchers SET
        voucher_type_id = ?, voucher_type = ?, date = ?, reference_no = ?,
        reference_date = ?, party_ledger_id = ?, is_interstate = ?, narration = ?,
        subtotal_paise = ?, cgst_paise = ?, sgst_paise = ?, igst_paise = ?,
        round_off_paise = ?, total_paise = ?, is_optional = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      typeId, input.voucherType, input.date, input.referenceNo ?? null,
      input.referenceDate ?? null, input.partyLedgerId ?? null, isInterState, input.narration ?? null,
      subtotalPaise, cgstPaise, sgstPaise, igstPaise, roundOffPaise, totalPaise, isOpt, voucherId
    );

    db.prepare('DELETE FROM voucher_entries WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM stock_movements WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM voucher_charges WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM bill_references WHERE voucher_id = ?').run(voucherId);
  } else {
    db.prepare(`
      INSERT INTO vouchers (
        id, voucher_type_id, voucher_type, voucher_number, date,
        reference_no, reference_date, party_ledger_id, is_interstate,
        narration, subtotal_paise, cgst_paise, sgst_paise, igst_paise,
        round_off_paise, total_paise, is_optional, is_cancelled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(
      voucherId, typeId, input.voucherType, assignedNumber, input.date,
      input.referenceNo ?? null, input.referenceDate ?? null, input.partyLedgerId ?? null, isInterState,
      input.narration ?? null, subtotalPaise, cgstPaise, sgstPaise, igstPaise,
      roundOffPaise, totalPaise, isOpt
    );
  }

  // Handle invoice-level charges if any
  if ((input as any).charges && Array.isArray((input as any).charges)) {
    recordVoucherCharges(db, voucherId, (input as any).charges);
  }

  return totalPaise;
}

export function insertVoucherEntriesAndDimensions(
  db: SqliteDatabase,
  voucherId: string,
  date: string,
  input: PostVoucherInput
): void {
  if (!input.entries || input.entries.length === 0) return;

  const insertEntryStmt = db.prepare(`
    INSERT INTO voucher_entries (
      id, voucher_id, entry_index, ledger_id, type, amount_paise, narration, voucher_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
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
      entry.narration ?? null,
      date
    );

    // Cost centres for this entry
    const entryCc = (input as any).costCentres?.filter((c: any) => c.entryIndex === idx || (!c.entryIndex && idx === 0));
    if (entryCc && entryCc.length > 0) {
      recordEntryCostCentres(db, entryId, entryCc);
    }

    // Bill references for this entry
    const entryBills = (input as any).billReferences?.filter((b: any) => b.ledgerId === entry.ledgerId || !b.ledgerId);
    if (entryBills && entryBills.length > 0) {
      recordBillReferences(db, {
        voucherId,
        entryId,
        ledgerId: entry.ledgerId,
        references: entryBills
      });
    }
  });
}

export function insertVoucherStockMovements(
  db: SqliteDatabase,
  voucherId: string,
  date: string,
  input: PostVoucherInput
): void {
  if (!input.stockMovements || input.stockMovements.length === 0) return;

  const insertMovementStmt = db.prepare(`
    INSERT INTO stock_movements (
      id, voucher_id, voucher_entry_index, item_id, godown_id,
      movement_type, qty_milli, free_qty_milli, rate_paise, amount_paise,
      discount_percent, gst_rate_percent, cgst_paise, sgst_paise,
      igst_paise, total_paise, voucher_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      Math.round((sm as any).freeQtyMilli || 0),
      Math.round(sm.ratePaise),
      Math.round(sm.amountPaise),
      sm.discountPercent || 0,
      sm.gstRatePercent || 0,
      Math.round(sm.cgstPaise || 0),
      Math.round(sm.sgstPaise || 0),
      Math.round(sm.igstPaise || 0),
      Math.round(sm.totalPaise || sm.amountPaise),
      date
    );
  });
}
