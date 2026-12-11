import type { SqliteDatabase } from '../../db/types';
import type { GstSummaryReport } from './types';
import { resolveVoucherGstLines } from '../gst/gstr1ExportHelper';

export interface GstFilter {
  fromDate?: string;
  toDate?: string;
}

export function generateGstSummaryReport(
  db: SqliteDatabase,
  filter?: GstFilter
): GstSummaryReport {
  let voucherSql = `
    SELECT v.*, pl.gstin AS party_gstin,
           pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.is_cancelled = 0 AND v.is_optional = 0
  `;
  const params: any[] = [];

  if (filter?.fromDate) {
    voucherSql += ' AND v.date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    voucherSql += ' AND v.date <= ?';
    params.push(filter.toDate);
  }

  const vouchers = db.prepare(voucherSql).all(...params) as any[];
  const isSupplierDebitNote = (v: any) =>
    v.voucher_type === 'Purchase Return' ||
    (v.voucher_type === 'Debit Note' &&
      (v.party_group_nature === 'Liability' || String(v.party_group_name || '').toLowerCase().includes('creditor')));

  let outwardTaxablePaise = 0;
  let outwardCgstPaise = 0;
  let outwardSgstPaise = 0;
  let outwardIgstPaise = 0;
  let outwardInvoiceCount = 0;

  let inwardTaxablePaise = 0;
  let inwardCgstPaise = 0;
  let inwardSgstPaise = 0;
  let inwardIgstPaise = 0;
  let inwardInvoiceCount = 0;

  const hsnGroups = new Map<string, any>();

  for (const v of vouchers) {
    const isOutwardNote = v.voucher_type === 'Credit Note' || v.voucher_type === 'Sales Return';
    const isCustomerDbn = v.voucher_type === 'Debit Note' && !isSupplierDebitNote(v);
    if (v.voucher_type === 'Sales' || isOutwardNote || isCustomerDbn) {
      const sign = isOutwardNote ? -1 : 1;
      if (v.voucher_type === 'Sales') outwardInvoiceCount++;
      outwardTaxablePaise += sign * (v.subtotal_paise || 0);
      outwardCgstPaise += sign * (v.cgst_paise || 0);
      outwardSgstPaise += sign * (v.sgst_paise || 0);
      outwardIgstPaise += sign * (v.igst_paise || 0);

      for (const gl of resolveVoucherGstLines(db, v)) {
        const ratePct = Number(((gl.rate_bp || 0) / 100).toFixed(2));
        const key = `${gl.hsn || '9999'}__${ratePct}`;
        if (!hsnGroups.has(key)) {
          hsnGroups.set(key, {
            hsnCode: gl.hsn || '9999',
            description: gl.desc || 'Goods / Services',
            qtyMilli: 0,
            unitSymbol: gl.uqc || 'Pcs',
            taxablePaise: 0,
            gstRatePercent: ratePct,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise: 0,
            totalPaise: 0
          });
        }
        const entry = hsnGroups.get(key)!;
        const taxLine = (gl.cgst_paise || 0) + (gl.sgst_paise || 0) + (gl.igst_paise || 0);
        entry.qtyMilli += sign * (gl.qty_milli || 0);
        entry.taxablePaise += sign * (gl.taxable_paise || 0);
        entry.cgstPaise += sign * (gl.cgst_paise || 0);
        entry.sgstPaise += sign * (gl.sgst_paise || 0);
        entry.igstPaise += sign * (gl.igst_paise || 0);
        entry.totalPaise += sign * ((gl.taxable_paise || 0) + taxLine);
      }
    } else if (v.voucher_type === 'Purchase' || isSupplierDebitNote(v)) {
      const sign = isSupplierDebitNote(v) ? -1 : 1;
      if (v.voucher_type === 'Purchase') inwardInvoiceCount++;
      inwardTaxablePaise += sign * (v.subtotal_paise || 0);
      inwardCgstPaise += sign * (v.cgst_paise || 0);
      inwardSgstPaise += sign * (v.sgst_paise || 0);
      inwardIgstPaise += sign * (v.igst_paise || 0);
    }
  }

  const outwardTotalTaxPaise = outwardCgstPaise + outwardSgstPaise + outwardIgstPaise;
  const inwardTotalTaxPaise = inwardCgstPaise + inwardSgstPaise + inwardIgstPaise;

  const netCgstLiabilityPaise = outwardCgstPaise - inwardCgstPaise;
  const netSgstLiabilityPaise = outwardSgstPaise - inwardSgstPaise;
  const netIgstLiabilityPaise = outwardIgstPaise - inwardIgstPaise;
  const netTotalLiabilityPaise = outwardTotalTaxPaise - inwardTotalTaxPaise;
  const hsnSummary = Array.from(hsnGroups.values());

  return {
    outwardTaxablePaise,
    outwardCgstPaise,
    outwardSgstPaise,
    outwardIgstPaise,
    outwardTotalTaxPaise,
    outwardInvoiceCount,
    inwardTaxablePaise,
    inwardCgstPaise,
    inwardSgstPaise,
    inwardIgstPaise,
    inwardTotalTaxPaise,
    inwardInvoiceCount,
    netCgstLiabilityPaise,
    netSgstLiabilityPaise,
    netIgstLiabilityPaise,
    netTotalLiabilityPaise,
    hsnSummary
  };
}
