import type { SqliteDatabase } from '../../db/types';
import { repairVoucherGstMismatches } from './voucherGstAttribution';

export interface GstVarianceItem {
  voucherId: string;
  voucherNumber: string;
  voucherType: string;
  date: string;
  partyName: string;
  booksTaxablePaise: number;
  booksTaxPaise: number;
  returnTaxablePaise: number;
  returnTaxPaise: number;
  taxableDiffPaise: number;
  taxDiffPaise: number;
  reasonCode: 'CHARGE_NOT_IN_RETURN_LINES' | 'MISSING_RETURN_LINES' | 'RATE_OR_ROUNDING_DIFF';
  reasonLabel: string;
  repairable: boolean;
}

export interface GstVarianceDrilldownResult {
  items: GstVarianceItem[];
  totalTaxableDiffPaise: number;
  totalTaxDiffPaise: number;
}

export function getGstVarianceDrilldown(
  db: SqliteDatabase,
  opts: { fromDate: string; toDate: string }
): GstVarianceDrilldownResult {
  const rows = db.prepare(`
    SELECT v.id, v.voucher_number, v.voucher_type, v.date,
           COALESCE(v.subtotal_paise, 0) AS books_taxable,
           (COALESCE(v.cgst_paise, 0) + COALESCE(v.sgst_paise, 0) + COALESCE(v.igst_paise, 0)) AS books_tax,
           COALESCE((SELECT SUM(taxable_paise) FROM voucher_gst_lines WHERE voucher_id = v.id), 0) AS ret_taxable,
           COALESCE((SELECT SUM(cgst_paise + sgst_paise + igst_paise) FROM voucher_gst_lines WHERE voucher_id = v.id), 0) AS ret_tax,
           (SELECT COUNT(*) FROM voucher_gst_lines WHERE voucher_id = v.id) AS ret_count,
           (SELECT COUNT(*) FROM voucher_charges WHERE voucher_id = v.id) AS charge_count,
           COALESCE(pl.name, 'Unregistered / Cash') AS party_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY v.date DESC, v.voucher_number DESC
  `).all(opts.fromDate, opts.toDate) as any[];

  const items: GstVarianceItem[] = [];
  let totalTaxableDiffPaise = 0;
  let totalTaxDiffPaise = 0;

  for (const r of rows) {
    const sign = r.voucher_type === 'Credit Note' || r.voucher_type === 'Sales Return' ? -1 : 1;
    const bTaxable = sign * (r.books_taxable || 0);
    const bTax = sign * (r.books_tax || 0);
    const rTaxable = sign * (r.ret_taxable || 0);
    const rTax = sign * (r.ret_tax || 0);

    const taxableDiff = bTaxable - rTaxable;
    const taxDiff = bTax - rTax;
    if (taxableDiff === 0 && taxDiff === 0) continue;

    let reasonCode: GstVarianceItem['reasonCode'] = 'RATE_OR_ROUNDING_DIFF';
    let reasonLabel = 'Tax rate or rounding difference between voucher and return lines';
    if ((r.ret_count || 0) === 0) {
      reasonCode = 'MISSING_RETURN_LINES';
      reasonLabel = 'No GST return lines generated for this voucher';
    } else if ((r.charge_count || 0) > 0) {
      reasonCode = 'CHARGE_NOT_IN_RETURN_LINES';
      reasonLabel = 'Taxable extra charge (freight/packing) not included in GST return lines';
    }

    totalTaxableDiffPaise += taxableDiff;
    totalTaxDiffPaise += taxDiff;

    items.push({
      voucherId: r.id,
      voucherNumber: r.voucher_number,
      voucherType: r.voucher_type,
      date: r.date,
      partyName: r.party_name,
      booksTaxablePaise: bTaxable,
      booksTaxPaise: bTax,
      returnTaxablePaise: rTaxable,
      returnTaxPaise: rTax,
      taxableDiffPaise: taxableDiff,
      taxDiffPaise: taxDiff,
      reasonCode,
      reasonLabel,
      repairable: true,
    });
  }

  return { items, totalTaxableDiffPaise, totalTaxDiffPaise };
}

export function repairSingleVoucherGstLines(
  db: SqliteDatabase,
  voucherId: string
): { repairedCount: number; repairedVoucherIds: string[] } {
  const row = db.prepare('SELECT date FROM vouchers WHERE id = ?').get(voucherId) as { date?: string } | undefined;
  if (!row?.date) return { repairedCount: 0, repairedVoucherIds: [] };
  const res = repairVoucherGstMismatches(db, { fromDate: row.date, toDate: row.date });
  return {
    repairedCount: res.repairedVoucherIds.includes(voucherId) ? 1 : res.repairedCount,
    repairedVoucherIds: res.repairedVoucherIds,
  };
}
