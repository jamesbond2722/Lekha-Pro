import type { SqliteDatabase } from '../../db/types';
import type { GstSummaryReport } from './types';

export interface GstFilter {
  fromDate?: string;
  toDate?: string;
}

export function generateGstSummaryReport(
  db: SqliteDatabase,
  filter?: GstFilter
): GstSummaryReport {
  let voucherSql = `
    SELECT * FROM vouchers
    WHERE is_cancelled = 0
  `;
  const params: any[] = [];

  if (filter?.fromDate) {
    voucherSql += ' AND date >= ?';
    params.push(filter.fromDate);
  }
  if (filter?.toDate) {
    voucherSql += ' AND date <= ?';
    params.push(filter.toDate);
  }

  const vouchers = db.prepare(voucherSql).all(...params) as any[];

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

  for (const v of vouchers) {
    if (v.voucher_type === 'Sales') {
      outwardInvoiceCount++;
      outwardTaxablePaise += v.subtotal_paise || 0;
      outwardCgstPaise += v.cgst_paise || 0;
      outwardSgstPaise += v.sgst_paise || 0;
      outwardIgstPaise += v.igst_paise || 0;
    } else if (v.voucher_type === 'Purchase') {
      inwardInvoiceCount++;
      inwardTaxablePaise += v.subtotal_paise || 0;
      inwardCgstPaise += v.cgst_paise || 0;
      inwardSgstPaise += v.sgst_paise || 0;
      inwardIgstPaise += v.igst_paise || 0;
    }
  }

  const outwardTotalTaxPaise = outwardCgstPaise + outwardSgstPaise + outwardIgstPaise;
  const inwardTotalTaxPaise = inwardCgstPaise + inwardSgstPaise + inwardIgstPaise;

  const netCgstLiabilityPaise = outwardCgstPaise - inwardCgstPaise;
  const netSgstLiabilityPaise = outwardSgstPaise - inwardSgstPaise;
  const netIgstLiabilityPaise = outwardIgstPaise - inwardIgstPaise;
  const netTotalLiabilityPaise = outwardTotalTaxPaise - inwardTotalTaxPaise;

  // HSN summary from sales stock movements
  let hsnSql = `
    SELECT 
      si.hsn_code,
      si.name as item_name,
      u.symbol as unit_symbol,
      sm.gst_rate_percent,
      SUM(sm.qty_milli) as total_qty_milli,
      SUM(sm.amount_paise) as total_taxable_paise,
      SUM(sm.cgst_paise) as total_cgst_paise,
      SUM(sm.sgst_paise) as total_sgst_paise,
      SUM(sm.igst_paise) as total_igst_paise,
      SUM(sm.total_paise) as total_gross_paise
    FROM stock_movements sm
    INNER JOIN vouchers v ON sm.voucher_id = v.id
    INNER JOIN stock_items si ON sm.item_id = si.id
    LEFT JOIN units u ON si.unit_id = u.id
    WHERE v.is_cancelled = 0 AND sm.movement_type = 'OUT'
  `;
  const hsnParams: any[] = [];

  if (filter?.fromDate) {
    hsnSql += ' AND v.date >= ?';
    hsnParams.push(filter.fromDate);
  }
  if (filter?.toDate) {
    hsnSql += ' AND v.date <= ?';
    hsnParams.push(filter.toDate);
  }

  hsnSql += ' GROUP BY si.hsn_code, sm.gst_rate_percent';

  const hsnRows = db.prepare(hsnSql).all(...hsnParams) as any[];

  const hsnSummary = hsnRows.map((r) => ({
    hsnCode: r.hsn_code,
    description: r.item_name,
    qtyMilli: r.total_qty_milli,
    unitSymbol: r.unit_symbol || 'Pcs',
    taxablePaise: r.total_taxable_paise,
    gstRatePercent: r.gst_rate_percent,
    cgstPaise: r.total_cgst_paise,
    sgstPaise: r.total_sgst_paise,
    igstPaise: r.total_igst_paise,
    totalPaise: r.total_gross_paise
  }));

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
