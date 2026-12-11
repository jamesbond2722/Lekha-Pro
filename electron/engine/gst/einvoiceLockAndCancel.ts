/**
 * LekhaPro: Phase 5B — e-Invoice IRN Immutability Lock & 24-Hour IRN Cancellation Engine
 * Rules:
 *  - Once an IRN is stored (and not IRN-cancelled), portal-reported fields (party GSTIN, date,
 *    invoice number, voucher type, items, taxes, totals, RCM, export details) are locked.
 *  - Corrections after IRN require a linked Credit Note / Debit Note, or IRN cancellation
 *    within the verified cancellation window (`EINVOICE_CANCEL_WINDOW_HOURS`, default 24h)
 *    with a mandatory reason and audit trail.
 *  - Posted vouchers are NEVER physically deleted.
 * Rule: Strictly <= 300 lines.
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import { withAudit } from '../audit/withAudit';
import { cancelVoucher } from '../cancelVoucher';
import { loadGstThresholds } from './applicabilityFacts';
import type { PostVoucherInput } from '../types';

export type IrnCancelReasonCode = '1' | '2' | '3' | '4';

export const IRN_CANCEL_REASON_LABELS: Record<IrnCancelReasonCode, string> = {
  '1': 'Duplicate Invoice',
  '2': 'Data Entry Mistake',
  '3': 'Order Cancelled',
  '4': 'Others'
};

export function assertEinvoiceNotLockedForEdit(
  db: SqliteDatabase,
  voucherId: string,
  input: PostVoucherInput
): void {
  const row = db
    .prepare('SELECT * FROM vouchers WHERE id = ?')
    .get(voucherId) as Record<string, any> | undefined;
  if (!row) return;

  const activeIrn = String(row.irn || '').trim();
  const status = String(row.einvoice_status || '').toUpperCase();
  if (!activeIrn || status === 'CANCELLED') return;

  const lockedFieldsChanged: string[] = [];
  if (input.date && input.date !== row.date) lockedFieldsChanged.push('Date');
  if (input.voucherType && input.voucherType !== row.voucher_type) lockedFieldsChanged.push('Voucher Type');
  if (input.voucherNumber && input.voucherNumber.trim() !== String(row.voucher_number || '').trim()) {
    lockedFieldsChanged.push('Invoice Number');
  }
  if ((input.partyLedgerId || null) !== (row.party_ledger_id || null)) {
    lockedFieldsChanged.push('Party / Buyer GSTIN');
  }
  if (Boolean(input.isInterState) !== Boolean(row.is_interstate)) {
    lockedFieldsChanged.push('Place of Supply / Inter-State');
  }
  if (Boolean(input.isRcm) !== Boolean(row.is_rcm)) {
    lockedFieldsChanged.push('Reverse Charge (RCM)');
  }
  if (Math.round(input.subtotalPaise || 0) !== Math.round(row.subtotal_paise || 0)) {
    lockedFieldsChanged.push('Taxable Value');
  }
  if (
    Math.round(input.cgstPaise || 0) !== Math.round(row.cgst_paise || 0) ||
    Math.round(input.sgstPaise || 0) !== Math.round(row.sgst_paise || 0) ||
    Math.round(input.igstPaise || 0) !== Math.round(row.igst_paise || 0)
  ) {
    lockedFieldsChanged.push('GST Tax Amounts');
  }
  if (Math.round(input.totalPaise || 0) !== Math.round(row.total_paise || 0)) {
    lockedFieldsChanged.push('Grand Total');
  }

  const oldMovs = db
    .prepare('SELECT item_id, qty_milli, rate_paise, amount_paise FROM stock_movements WHERE voucher_id = ? ORDER BY voucher_entry_index ASC')
    .all(voucherId) as Array<{ item_id: string; qty_milli: number; rate_paise: number; amount_paise: number }>;
  const newMovs = input.stockMovements || [];
  if (oldMovs.length !== newMovs.length) {
    lockedFieldsChanged.push('Line Items');
  } else {
    for (let i = 0; i < oldMovs.length; i++) {
      const o = oldMovs[i];
      const n = newMovs[i];
      if (
        o.item_id !== n.itemId ||
        Math.round(o.qty_milli) !== Math.round(n.qtyMilli) ||
        Math.round(o.rate_paise) !== Math.round(n.ratePaise) ||
        Math.round(o.amount_paise) !== Math.round(n.amountPaise)
      ) {
        lockedFieldsChanged.push('Line Items');
        break;
      }
    }
  }

  if (lockedFieldsChanged.length > 0) {
    throw new Error(
      `Invoice #${row.voucher_number} is locked because an e-Invoice IRN (${activeIrn.slice(0, 12)}…) is active (attempted change: ${lockedFieldsChanged.join(', ')}). Cancel the IRN within 24 hours or issue a linked Credit/Debit Note.`
    );
  }
}

function parseAckTimestampMs(rawAckDate?: string | null, fallbackIso?: string | null): number | null {
  const s = String(rawAckDate || '').trim();
  if (s) {
    const dmy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[\sT]+(\d{2}:\d{2}(?::\d{2})?))?/);
    if (dmy) {
      const time = dmy[4] ? (dmy[4].length === 5 ? `${dmy[4]}:00` : dmy[4]) : '00:00:00';
      const dt = new Date(`${dmy[3]}-${dmy[2]}-${dmy[1]}T${time}Z`).getTime();
      if (!Number.isNaN(dt)) return dt;
    }
    const isoLike = s.includes('T') ? s : s.replace(' ', 'T') + (s.includes(':') ? 'Z' : 'T00:00:00Z');
    const dt = new Date(isoLike).getTime();
    if (!Number.isNaN(dt)) return dt;
  }
  if (fallbackIso) {
    const dt = new Date(fallbackIso).getTime();
    if (!Number.isNaN(dt)) return dt;
  }
  return null;
}

export function cancelEinvoiceIrn(
  db: SqliteDatabase,
  params: {
    voucherId: string;
    reasonCode: IrnCancelReasonCode;
    reason: string;
    cancelledAtIso?: string;
    performedBy?: string;
    context?: any;
  }
): { success: boolean; voucherId: string; irn: string; cancelledAt: string } {
  const cleanReason = String(params.reason || '').trim();
  if (!cleanReason) {
    throw new Error('IRN cancellation reason is required.');
  }
  const code: IrnCancelReasonCode = params.reasonCode in IRN_CANCEL_REASON_LABELS ? params.reasonCode : '4';

  const vch = db
    .prepare('SELECT id, voucher_number, irn, irn_ack_date, einvoice_exported_at, einvoice_status, eway_bill_no, is_cancelled FROM vouchers WHERE id = ?')
    .get(params.voucherId) as any;

  if (!vch) {
    throw new Error(`Voucher "${params.voucherId}" not found.`);
  }
  const irn = String(vch.irn || '').trim();
  if (!irn) {
    throw new Error(`Voucher #${vch.voucher_number} does not have an active IRN to cancel.`);
  }
  if (String(vch.einvoice_status || '').toUpperCase() === 'CANCELLED') {
    throw new Error(`IRN for invoice #${vch.voucher_number} is already cancelled.`);
  }
  if (String(vch.eway_bill_no || '').trim()) {
    throw new Error(
      `[Code 2230] Cannot cancel IRN while E-Way Bill (${vch.eway_bill_no}) is active. Cancel the E-Way Bill first.`
    );
  }

  const { map: th } = loadGstThresholds(db);
  const maxHours = th.EINVOICE_CANCEL_WINDOW_HOURS || 24;
  const nowIso = params.cancelledAtIso || new Date().toISOString();
  const ackMs = parseAckTimestampMs(vch.irn_ack_date, vch.einvoice_exported_at);
  const nowMs = new Date(nowIso).getTime();

  if (ackMs !== null && !Number.isNaN(nowMs)) {
    const elapsedHours = (nowMs - ackMs) / 3_600_000;
    if (elapsedHours > maxHours) {
      throw new Error(
        `IRN cancellation window (${maxHours} hours) has expired (${elapsedHours.toFixed(1)} hours elapsed since Ack Date). Issue a linked Credit Note (CRN) or Debit Note (DBN) instead.`
      );
    }
  }

  const actor = params.performedBy || params.context?.userId || 'User';
  const label = IRN_CANCEL_REASON_LABELS[code];

  withAudit<boolean>({
    db,
    entityType: 'einvoice_irn_cancel',
    entityId: params.voucherId,
    action: 'CANCEL',
    loadBefore: () => ({ irn, einvoice_status: vch.einvoice_status, irn_ack_date: vch.irn_ack_date }),
    operation: () => {
      db.prepare(`
        UPDATE vouchers
        SET einvoice_status = 'CANCELLED',
            irn_cancelled_at = ?,
            irn_cancel_code = ?,
            irn_cancel_reason = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(nowIso, code, `${label}: ${cleanReason}`, params.voucherId);

      db.prepare(`
        INSERT INTO audit_log (id, entity_type, entity_id, action, details_json, performed_by, created_at)
        VALUES (?, 'einvoice_irn', ?, 'cancel', ?, ?, CURRENT_TIMESTAMP)
      `).run(
        `audit_${crypto.randomUUID()}`,
        params.voucherId,
        JSON.stringify({ irn, reasonCode: code, reasonLabel: label, reason: cleanReason, cancelledAt: nowIso }),
        actor
      );

      if (!vch.is_cancelled) {
        const cancelRes = cancelVoucher(db, params.voucherId, `IRN Cancelled (${label}): ${cleanReason}`, actor);
        if (!cancelRes.success) {
          throw new Error(cancelRes.error || 'Could not cancel underlying voucher after IRN cancellation.');
        }
      }
      return true;
    },
    loadAfter: () => ({ irn, einvoice_status: 'CANCELLED', irn_cancelled_at: nowIso }),
    context: params.context
  });

  return { success: true, voucherId: params.voucherId, irn, cancelledAt: nowIso };
}
