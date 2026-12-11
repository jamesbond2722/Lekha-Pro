/**
 * LekhaPro: Phase P21 — Layer-0 e-Invoice QR Fast Path
 * Decodes signed Indian GST IRP e-Invoice QR payloads before heavy OCR runs,
 * giving instant, high-confidence Supplier GSTIN, Invoice No., Date, Grand Total,
 * and Main HSN, and flagging any OCR-vs-QR mismatch.
 */

import { decodeSignedEinvoiceQrToken, type DecodedEinvoiceQr, type QrMergeConflict } from './qrReader';
import type { ScanInvoice } from '../../../scan-engine/src/core/types';

export interface QrFastPathResult {
  matched: boolean;
  decoded: DecodedEinvoiceQr | null;
  conflicts: QrMergeConflict[];
  invoice: ScanInvoice;
}

export function applyEinvoiceQrFastPath(
  invoice: ScanInvoice,
  rawQrToken: string
): QrFastPathResult {
  const decoded = decodeSignedEinvoiceQrToken(rawQrToken);
  if (!decoded) {
    return { matched: false, decoded: null, conflicts: [], invoice };
  }

  const conflicts: QrMergeConflict[] = [];
  const checkConflict = (field: string, ocrVal: string | undefined | null, qrVal: string) => {
    const o = (ocrVal || '').trim();
    const q = (qrVal || '').trim();
    if (o && q && o.toUpperCase() !== q.toUpperCase()) {
      conflicts.push({ field, ocrValue: o, qrValue: q });
    }
  };

  checkConflict('Supplier GSTIN', invoice.supplier?.gstin?.value, decoded.sellerGstin);
  checkConflict('Invoice No.', invoice.invoiceNo?.value, decoded.docNo);
  checkConflict('Invoice Date', invoice.invoiceDate?.value, decoded.docDtIso);
  if (
    invoice.totals?.grandTotal?.value &&
    decoded.totInvValPaise > 0 &&
    Math.abs(invoice.totals.grandTotal.value - decoded.totInvValPaise) > 100
  ) {
    conflicts.push({
      field: 'Grand Total',
      ocrValue: (invoice.totals.grandTotal.value / 100).toFixed(2),
      qrValue: (decoded.totInvValPaise / 100).toFixed(2)
    });
  }

  const next: ScanInvoice = {
    ...invoice,
    supplier: {
      ...invoice.supplier,
      gstin: decoded.sellerGstin
        ? { ...invoice.supplier.gstin, value: decoded.sellerGstin, confidence: 1, status: 'ok' }
        : invoice.supplier.gstin
    },
    invoiceNo: decoded.docNo
      ? { ...invoice.invoiceNo, value: decoded.docNo, confidence: 1, status: 'ok' }
      : invoice.invoiceNo,
    invoiceDate: decoded.docDtIso
      ? { ...invoice.invoiceDate, value: decoded.docDtIso, confidence: 1, status: 'ok' }
      : invoice.invoiceDate,
    totals: {
      ...invoice.totals,
      grandTotal: decoded.totInvValPaise > 0
        ? { ...invoice.totals.grandTotal, value: decoded.totInvValPaise, confidence: 1, status: 'ok' }
        : invoice.totals.grandTotal
    }
  };

  return { matched: true, decoded, conflicts, invoice: next };
}
