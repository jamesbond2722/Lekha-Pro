/**
 * LekhaPro: Payment Advice, UPI QR & Vendor Payment Batch Export Engine
 * Rule: Strictly < 300 lines.
 * Rule: All amounts integer paise.
 */

import type { SqliteDatabase } from '../../db/types';
import type { VendorPaymentRow } from './types';

export interface PaymentAdviceBillRow {
  refType: string;
  refName: string;
  amountPaise: number;
  type: 'Dr' | 'Cr';
}

export interface PaymentAdviceData {
  voucherId: string;
  voucherNumber: string;
  date: string;
  voucherType: string;
  partyName: string;
  partyBankName: string | null;
  partyAccountNo: string | null;
  partyIfsc: string | null;
  amountPaise: number;
  narration: string | null;
  upiQrString?: string;
  companyName?: string | null;
  companyGstin?: string | null;
  companyAddress?: string | null;
  bankLedgerName?: string | null;
  instrumentType?: string | null;
  chequeNo?: string | null;
  bills?: PaymentAdviceBillRow[];
}

export function generateUpiQrString(options: {
  upiId: string;
  payeeName: string;
  amountPaise?: number;
  transactionNote?: string;
}): string {
  const params = new URLSearchParams();
  params.append('pa', options.upiId.trim());
  params.append('pn', options.payeeName.trim());
  params.append('cu', 'INR');

  if (options.amountPaise !== undefined && options.amountPaise > 0) {
    const rupees = (options.amountPaise / 100).toFixed(2);
    params.append('am', rupees);
  }

  if (options.transactionNote) {
    params.append('tn', options.transactionNote.trim());
  }

  return `upi://pay?${params.toString()}`;
}

export function generatePaymentAdvice(
  db: SqliteDatabase,
  voucherId: string
): PaymentAdviceData {
  const row = db.prepare(`
    SELECT
      v.id AS voucher_id,
      v.voucher_number,
      v.date,
      v.voucher_type,
      v.total_paise,
      v.narration,
      v.instrument_type,
      v.cheque_no,
      v.reference_no,
      pl.name AS party_name,
      pl.bank_name,
      pl.bank_account_no,
      pl.bank_ifsc
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.id = ?
  `).get(voucherId) as any;

  if (!row) {
    throw new Error(`Voucher with id ${voucherId} not found.`);
  }

  let partyName = row.party_name || null;
  let partyBankName = row.bank_name || null;
  let partyAccountNo = row.bank_account_no || null;
  let partyIfsc = row.bank_ifsc || null;

  if (!partyName) {
    const drEntry = db.prepare(`
      SELECT l.name, l.bank_name, l.bank_account_no, l.bank_ifsc
      FROM voucher_entries ve
      JOIN ledgers l ON ve.ledger_id = l.id
      WHERE ve.voucher_id = ? AND ve.type = 'Dr'
      ORDER BY ve.entry_index ASC LIMIT 1
    `).get(voucherId) as any;
    if (drEntry) {
      partyName = drEntry.name;
      partyBankName = drEntry.bank_name || null;
      partyAccountNo = drEntry.bank_account_no || null;
      partyIfsc = drEntry.bank_ifsc || null;
    }
  }

  const crEntry = db.prepare(`
    SELECT l.name
    FROM voucher_entries ve
    JOIN ledgers l ON ve.ledger_id = l.id
    WHERE ve.voucher_id = ? AND ve.type = 'Cr'
    ORDER BY ve.entry_index ASC LIMIT 1
  `).get(voucherId) as { name: string } | undefined;

  const billRows = db.prepare(`
    SELECT ref_type, ref_name, amount_paise, type
    FROM bill_references
    WHERE voucher_id = ?
    ORDER BY rowid ASC
  `).all(voucherId) as Array<{ ref_type: string; ref_name: string; amount_paise: number; type: 'Dr' | 'Cr' }>;

  let settingsRow: { company_name?: string; gstin?: string; address?: string } | undefined;
  try {
    settingsRow = db.prepare("SELECT company_name, gstin, address FROM settings WHERE id = 'current'").get() as any;
  } catch {
    settingsRow = undefined;
  }

  return {
    voucherId: row.voucher_id,
    voucherNumber: row.voucher_number,
    date: row.date,
    voucherType: row.voucher_type,
    partyName: partyName || 'Cash / Party',
    partyBankName,
    partyAccountNo,
    partyIfsc,
    amountPaise: row.total_paise,
    narration: row.narration || null,
    companyName: settingsRow?.company_name || null,
    companyGstin: settingsRow?.gstin || null,
    companyAddress: settingsRow?.address || null,
    bankLedgerName: crEntry?.name || null,
    instrumentType: row.instrument_type || null,
    chequeNo: row.cheque_no || row.reference_no || null,
    bills: billRows.map((b) => ({
      refType: b.ref_type,
      refName: b.ref_name,
      amountPaise: b.amount_paise,
      type: b.type
    }))
  };
}

export function generateVendorPaymentCsv(
  payments: VendorPaymentRow[],
  format: 'STANDARD' | 'HDFC' | 'ICICI' | 'SBI' = 'STANDARD'
): string {
  if (payments.length === 0) {
    return '';
  }

  const escapeCsv = (str: string | undefined | null) => {
    if (!str) return '""';
    const clean = str.replace(/"/g, '""');
    return `"${clean}"`;
  };

  const lines: string[] = [];

  if (format === 'HDFC') {
    lines.push('Transaction Type,Beneficiary Code,Beneficiary Account No,Amount,Beneficiary Name,IFSC Code,Remarks');
    for (const p of payments) {
      const amountRupees = (p.amountPaise / 100).toFixed(2);
      lines.push([
        'NEFT',
        escapeCsv(p.payeeName.slice(0, 15).replace(/\s+/g, '')),
        escapeCsv(p.accountNo),
        amountRupees,
        escapeCsv(p.payeeName),
        escapeCsv(p.ifsc),
        escapeCsv(p.remarks || 'Vendor Payment')
      ].join(','));
    }
  } else if (format === 'ICICI') {
    lines.push('PAYMENT_MODE,BENEFICIARY_NAME,ACCOUNT_NUMBER,AMOUNT,IFSC_CODE,REMARKS');
    for (const p of payments) {
      const amountRupees = (p.amountPaise / 100).toFixed(2);
      lines.push([
        'NEFT',
        escapeCsv(p.payeeName),
        escapeCsv(p.accountNo),
        amountRupees,
        escapeCsv(p.ifsc),
        escapeCsv(p.remarks || 'Vendor Payment')
      ].join(','));
    }
  } else if (format === 'SBI') {
    lines.push('Account No,Amount,Beneficiary Name,IFSC,Transaction Remarks');
    for (const p of payments) {
      const amountRupees = (p.amountPaise / 100).toFixed(2);
      lines.push([
        escapeCsv(p.accountNo),
        amountRupees,
        escapeCsv(p.payeeName),
        escapeCsv(p.ifsc),
        escapeCsv(p.remarks || 'Vendor Payment')
      ].join(','));
    }
  } else {
    // STANDARD format
    lines.push('Beneficiary Name,Beneficiary Account No,IFSC Code,Amount (INR),Transaction Remarks');
    for (const p of payments) {
      const amountRupees = (p.amountPaise / 100).toFixed(2);
      lines.push([
        escapeCsv(p.payeeName),
        escapeCsv(p.accountNo),
        escapeCsv(p.ifsc),
        amountRupees,
        escapeCsv(p.remarks || 'Vendor Payment')
      ].join(','));
    }
  }

  return lines.join('\r\n');
}
