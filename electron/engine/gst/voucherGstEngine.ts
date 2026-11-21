/**
 * LekhaPro: Voucher GST Calculation & Line Items Engine
 * Rule: Strictly < 300 lines.
 * Rule: Zero float money (all integer paise), rates in integer basis points (rate_bp).
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../../db/types';
import type { VoucherGstLine, SupplyType, ItcClass } from './types';

export function computeGstBreakup(
  taxablePaise: number,
  rateBp: number,
  isInterState: boolean,
  cessBp: number = 0
): {
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  cessPaise: number;
  totalGstPaise: number;
  totalInvoicePaise: number;
} {
  const taxable = Math.round(taxablePaise);
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (isInterState) {
    igst = Math.round((taxable * rateBp) / 10000);
  } else {
    // Intrastate: CGST 50%, SGST 50%
    const halfRate = rateBp / 2;
    cgst = Math.round((taxable * halfRate) / 10000);
    sgst = cgst;
  }

  const cess = cessBp > 0 ? Math.round((taxable * cessBp) / 10000) : 0;
  const totalGst = cgst + sgst + igst + cess;

  return {
    cgstPaise: cgst,
    sgstPaise: sgst,
    igstPaise: igst,
    cessPaise: cess,
    totalGstPaise: totalGst,
    totalInvoicePaise: taxable + totalGst
  };
}

export function classifySupplyType(params: {
  partyGstin?: string | null;
  isInterState: boolean;
  invoiceValuePaise: number;
  isExport?: boolean;
  isSez?: boolean;
  isRcm?: boolean;
  isNilOrExempt?: boolean;
  isNonGst?: boolean;
}): SupplyType {
  if (params.isRcm) return 'RCM';
  if (params.isExport) return 'EXPWP';
  if (params.isSez) return 'SEZWP';
  if (params.isNonGst) return 'NON_GST';
  if (params.isNilOrExempt) return 'EXEMPT';

  const hasGstin = params.partyGstin && params.partyGstin.trim().length === 15;
  if (hasGstin) {
    return 'B2B';
  }

  // Unregistered B2C
  if (params.isInterState && params.invoiceValuePaise > 25000000) {
    return 'B2CL'; // B2C Large (> Rs 2.5 Lakhs interstate)
  }

  return 'B2CS'; // B2C Small
}

export function recordVoucherGstLines(
  db: SqliteDatabase,
  voucherId: string,
  lines: Array<{
    lineNo: number;
    hsn: string;
    taxablePaise: number;
    rateBp: number;
    cgstPaise?: number;
    sgstPaise?: number;
    igstPaise?: number;
    cessPaise?: number;
    itcClass?: ItcClass;
    supplyType?: SupplyType;
  }>
): void {
  // Clear any existing lines for this voucher
  db.prepare('DELETE FROM voucher_gst_lines WHERE voucher_id = ?').run(voucherId);

  const insertStmt = db.prepare(`
    INSERT INTO voucher_gst_lines (
      id, voucher_id, line_no, hsn, taxable_paise, rate_bp,
      cgst_paise, sgst_paise, igst_paise, cess_paise,
      itc_class, supply_type, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();

  for (const line of lines) {
    const id = `vgl_${crypto.randomUUID()}`;
    insertStmt.run(
      id,
      voucherId,
      line.lineNo,
      line.hsn.trim(),
      Math.round(line.taxablePaise),
      line.rateBp,
      Math.round(line.cgstPaise || 0),
      Math.round(line.sgstPaise || 0),
      Math.round(line.igstPaise || 0),
      Math.round(line.cessPaise || 0),
      line.itcClass || 'eligible',
      line.supplyType || 'B2B',
      now
    );
  }
}

export function getVoucherGstLines(
  db: SqliteDatabase,
  voucherId: string
): VoucherGstLine[] {
  return db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC')
    .all(voucherId) as VoucherGstLine[];
}

export function createRcmLiabilityEntries(
  db: SqliteDatabase,
  input: {
    voucherId: string;
    voucherDate: string;
    rcmTaxPaise: number;
    rcmLiabilityLedgerId: string;
    rcmItcLedgerId: string;
  }
): void {
  // RCM creates Dr ITC Ledger, Cr RCM Output Liability Ledger
  const id1 = `ve_rcm_dr_${crypto.randomUUID()}`;
  const id2 = `ve_rcm_cr_${crypto.randomUUID()}`;

  db.prepare(`
    INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, narration, voucher_date)
    VALUES (?, ?, 10, ?, 'Dr', ?, 'RCM ITC Availment', ?)
  `).run(id1, input.voucherId, input.rcmItcLedgerId, input.rcmTaxPaise, input.voucherDate);

  db.prepare(`
    INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, narration, voucher_date)
    VALUES (?, ?, 11, ?, 'Cr', ?, 'RCM Tax Liability', ?)
  `).run(id2, input.voucherId, input.rcmLiabilityLedgerId, input.rcmTaxPaise, input.voucherDate);
}
