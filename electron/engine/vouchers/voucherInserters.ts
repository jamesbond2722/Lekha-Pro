import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import type { PostVoucherInput } from '../types';
import { VoucherTypeConfig } from './voucherMatrix';
import { recordVoucherCharges } from './voucherChargesEngine';
import { recordBillReferences } from './billTrackingEngine';
import { recordEntryCostCentres } from './costCentreEngine';
import { createOrGetBatch, recordBatchMovement } from '../inventory/batchEngine';
import { registerSerialsOnPurchase, issueSerialsOnSale } from '../inventory/serialEngine';
import { autoRegisterVoucherCheque } from '../banking/pdcEngine';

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
  const isRcm = input.isRcm ? 1 : 0;
  const isTaxInclusive = input.isTaxInclusive ? 1 : 0;
  const acPayee = input.acPayee === false ? 0 : 1;
  const isPdc = input.isPostDated ? 1 : 0;
  const isOpt = (input.isOptional || isPdc === 1 || cfg.is_optional || (!cfg.affects_accounts && !cfg.affects_stock)) ? 1 : 0;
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
        voucher_type_id = ?, voucher_type = ?, voucher_number = ?, date = ?, reference_no = ?,
        reference_date = ?, party_ledger_id = ?, source_voucher_id = ?, is_interstate = ?,
        is_rcm = ?, is_tax_inclusive = ?, narration = ?,
        subtotal_paise = ?, cgst_paise = ?, sgst_paise = ?, igst_paise = ?,
        round_off_paise = ?, total_paise = ?, is_optional = ?, is_post_dated = ?,
        instrument_type = ?, cheque_no = ?, cheque_date = ?, bank_name = ?, ac_payee = ?,
        transporter_id = ?, transporter_name = ?, transport_mode = ?, vehicle_number = ?, vehicle_type = ?, transport_doc_no = ?, transport_doc_date = ?, distance_km = ?, eway_sub_supply_type = ?, eway_transaction_type = ?, eway_bill_no = ?,
        currency_code = ?, exchange_rate_paise = ?, foreign_total_cents = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      typeId, input.voucherType, assignedNumber, input.date, input.referenceNo ?? null,
      input.referenceDate ?? null, input.partyLedgerId ?? null, input.sourceVoucherId ?? null, isInterState,
      isRcm, isTaxInclusive, input.narration ?? null,
      subtotalPaise, cgstPaise, sgstPaise, igstPaise, roundOffPaise, totalPaise, isOpt, isPdc,
      input.instrumentType ?? null, input.chequeNo ?? null, input.chequeDate ?? null, input.bankName ?? null, acPayee,
      input.transporterId ?? null, input.transporterName ?? null, input.transportMode ?? null, input.vehicleNumber ?? null, input.vehicleType ?? null, input.transportDocNo ?? null, input.transportDocDate ?? null, input.distanceKm ?? null, input.ewaySubSupplyType ?? null, input.ewayTransactionType ?? null, input.ewayBillNo ?? null,
      input.currencyCode || 'INR', Math.round(input.exchangeRatePaise || 100), Math.round(input.foreignTotalCents || 0), voucherId
    );

    db.prepare('DELETE FROM voucher_entry_costcentres WHERE entry_id IN (SELECT id FROM voucher_entries WHERE voucher_id = ?)').run(voucherId);
    db.prepare('DELETE FROM voucher_entries WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM stock_movements WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM batch_movements WHERE voucher_id = ?').run(voucherId);
    db.prepare("UPDATE serials SET status = 'in_stock', sale_voucher_id = NULL WHERE sale_voucher_id = ?").run(voucherId);
    db.prepare("DELETE FROM serials WHERE purchase_voucher_id = ? AND status = 'in_stock'").run(voucherId);
    db.prepare('DELETE FROM voucher_charges WHERE voucher_id = ?').run(voucherId);
    db.prepare('DELETE FROM bill_references WHERE voucher_id = ?').run(voucherId);
  } else {
    db.prepare(`
      INSERT INTO vouchers (
        id, voucher_type_id, voucher_type, series_id, voucher_number, date,
        reference_no, reference_date, party_ledger_id, source_voucher_id, is_interstate,
        is_rcm, is_tax_inclusive, narration, subtotal_paise, cgst_paise, sgst_paise, igst_paise,
        round_off_paise, total_paise, is_optional, is_post_dated,
        instrument_type, cheque_no, cheque_date, bank_name, ac_payee,
        transporter_id, transporter_name, transport_mode, vehicle_number, vehicle_type, transport_doc_no, transport_doc_date, distance_km, eway_sub_supply_type, eway_transaction_type, eway_bill_no,
        currency_code, exchange_rate_paise, foreign_total_cents, is_cancelled, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).run(
      voucherId, typeId, input.voucherType, input.seriesId ?? null, assignedNumber, input.date,
      input.referenceNo ?? null, input.referenceDate ?? null, input.partyLedgerId ?? null, input.sourceVoucherId ?? null, isInterState,
      isRcm, isTaxInclusive, input.narration ?? null, subtotalPaise, cgstPaise, sgstPaise, igstPaise,
      roundOffPaise, totalPaise, isOpt, isPdc,
      input.instrumentType ?? null, input.chequeNo ?? null, input.chequeDate ?? null, input.bankName ?? null, acPayee,
      input.transporterId ?? null, input.transporterName ?? null, input.transportMode ?? null, input.vehicleNumber ?? null, input.vehicleType ?? null, input.transportDocNo ?? null, input.transportDocDate ?? null, input.distanceKm ?? null, input.ewaySubSupplyType ?? null, input.ewayTransactionType ?? null, input.ewayBillNo ?? null,
      input.currencyCode || 'INR', Math.round(input.exchangeRatePaise || 100), Math.round(input.foreignTotalCents || 0)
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

  const partyIdx = input.partyLedgerId
    ? input.entries.findIndex((e) => e.ledgerId === input.partyLedgerId)
    : -1;
  const fallbackBillEntryIdx = partyIdx >= 0 ? partyIdx : 0;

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
    const entryCc = (input as any).costCentres?.filter((c: any) =>
      c.entryIndex !== undefined ? c.entryIndex === idx : idx === 0
    );
    if (entryCc && entryCc.length > 0) {
      recordEntryCostCentres(db, entryId, entryCc);
    }

    // Bill references for this entry (match explicit ledgerId or party row, never blindly row 0)
    const entryBills = (input as any).billReferences?.filter((b: any) =>
      b.ledgerId ? b.ledgerId === entry.ledgerId : idx === fallbackBillEntryIdx
    );
    if (entryBills && entryBills.length > 0) {
      recordBillReferences(db, {
        voucherId,
        entryId,
        ledgerId: entry.ledgerId,
        references: entryBills
      });
    }
  });

  autoRegisterVoucherCheque(db, {
    voucherId,
    voucherDate: input.chequeDate || date,
    chequeNo: input.chequeNo,
    isPostDated: input.isPostDated,
    entries: input.entries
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
      igst_paise, total_paise, is_tax_inclusive, inclusive_rate_paise, voucher_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
      sm.isTaxInclusive ? 1 : 0,
      Math.round(sm.inclusiveRatePaise || 0),
      date
    );

    if (sm.batchNo && sm.batchNo.trim() && sm.qtyMilli > 0) {
      const batch = createOrGetBatch(db, {
        itemId: sm.itemId,
        batchNo: sm.batchNo.trim(),
        mfgDate: sm.mfgDate || null,
        expiryDate: sm.expiryDate || date,
        mrpPaise: Math.round(sm.ratePaise || 0)
      });
      recordBatchMovement(db, {
        batchId: batch.id,
        godownId: sm.godownId || 'godown_main',
        voucherId,
        movementType: sm.movementType,
        qtyMilli: Math.round(sm.qtyMilli),
        date
      });
    }

    if (Array.isArray(sm.serialNos) && sm.serialNos.length > 0) {
      const cleaned = sm.serialNos.map((s) => s.trim()).filter(Boolean);
      if (cleaned.length > 0) {
        if (sm.movementType === 'IN') {
          registerSerialsOnPurchase(db, {
            itemId: sm.itemId,
            serialNos: cleaned,
            purchaseVoucherId: voucherId,
            purchaseDate: date
          });
        } else {
          issueSerialsOnSale(db, {
            itemId: sm.itemId,
            serialNos: cleaned,
            saleVoucherId: voucherId
          });
        }
      }
    }
  });
}


export function insertVoucherOrderLines(
  db: SqliteDatabase,
  voucherId: string,
  date: string,
  input: PostVoucherInput
): void {
  try {
    db.prepare('DELETE FROM voucher_order_lines WHERE voucher_id = ?').run(voucherId);
  } catch {
    return;
  }
  if (!input.stockMovements || input.stockMovements.length === 0) return;

  const stmt = db.prepare(`
    INSERT INTO voucher_order_lines (
      id, voucher_id, line_no, item_id, godown_id, qty_milli, free_qty_milli,
      rate_paise, amount_paise, discount_percent, gst_rate_percent,
      cgst_paise, sgst_paise, igst_paise, total_paise, is_tax_inclusive, inclusive_rate_paise, voucher_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  input.stockMovements.forEach((sm, idx) => {
    stmt.run(
      sm.id || `vol_${crypto.randomUUID()}`,
      voucherId,
      idx + 1,
      sm.itemId,
      sm.godownId ?? null,
      Math.round(sm.qtyMilli || 0),
      Math.round((sm as any).freeQtyMilli || 0),
      Math.round(sm.ratePaise || 0),
      Math.round(sm.amountPaise || 0),
      sm.discountPercent || 0,
      sm.gstRatePercent || 0,
      Math.round(sm.cgstPaise || 0),
      Math.round(sm.sgstPaise || 0),
      Math.round(sm.igstPaise || 0),
      Math.round(sm.totalPaise || sm.amountPaise || 0),
      sm.isTaxInclusive ? 1 : 0,
      Math.round(sm.inclusiveRatePaise || 0),
      date
    );
  });
}
