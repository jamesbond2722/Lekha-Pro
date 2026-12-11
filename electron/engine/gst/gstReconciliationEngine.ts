import type { SqliteDatabase } from '../../db/types';
import { generateGstr1Summary } from './gstr1Engine';
import { generateGstr3bSummary } from './gstr3bEngine';

export interface GstComparisonResult {
  outward: {
    booksTaxablePaise: number;
    booksTaxPaise: number;
    gstr1TaxablePaise: number;
    gstr1TaxPaise: number;
    gstr3bTaxablePaise: number;
    gstr3bTaxPaise: number;
    outwardDiffPaise: number;
  };
  inward: {
    booksPurchaseTaxablePaise: number;
    booksItcPaise: number;
    gstr3bNetItcPaise: number;
    gstr2bImportedItcPaise: number;
    gstr2bMatchedItcPaise: number;
    itcDiffPaise: number;
  };
  dispatchQueue: Array<{
    id: string;
    voucherNumber: string;
    voucherType: string;
    date: string;
    partyName: string;
    partyGstin: string;
    isInterState: boolean;
    totalPaise: number;
    irn: string | null;
    irnAckNo: string | null;
    irnAckDate: string | null;
    ewayBillNo: string | null;
    ewayBillDate: string | null;
    einvoiceEligible: boolean;
    ewayEligible: boolean;
  }>;
}

export function getGstAuditComparison(
  db: SqliteDatabase,
  opts: { fromDate: string; toDate: string; filingPeriod: string; gstin?: string }
): GstComparisonResult {
  const gstr1 = generateGstr1Summary(db, opts);
  const gstr3b = generateGstr3bSummary(db, { ...opts, period: opts.filingPeriod });

  const isSupplierDebitNote = (r: any) =>
    r.voucher_type === 'Purchase Return' ||
    (r.voucher_type === 'Debit Note' &&
      (r.party_group_nature === 'Liability' || String(r.party_group_name || '').toLowerCase().includes('creditor')));

  const outRows = db.prepare(`
    SELECT v.id, v.voucher_number, v.voucher_type, v.date, v.subtotal_paise,
      v.cgst_paise, v.sgst_paise, v.igst_paise, v.total_paise, v.is_interstate,
      v.irn, v.irn_ack_no, v.irn_ack_date, v.eway_bill_no, v.eway_bill_date,
      COALESCE(pl.name, 'Unregistered / Cash') AS party_name,
      COALESCE(pl.gstin, '') AS party_gstin,
      pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY v.date DESC, v.voucher_number DESC
  `).all(opts.fromDate, opts.toDate) as any[];

  let booksTaxable = 0;
  let booksTax = 0;
  const outwardVoucherRows = outRows.filter((r) => !isSupplierDebitNote(r));
  for (const r of outwardVoucherRows) {
    const sign = (r.voucher_type === 'Credit Note' || r.voucher_type === 'Sales Return') ? -1 : 1;
    booksTaxable += sign * (r.subtotal_paise || 0);
    booksTax += sign * ((r.cgst_paise || 0) + (r.sgst_paise || 0) + (r.igst_paise || 0));
  }

  let g1Taxable = (gstr1.nil?.nil_amt_paise || 0) + (gstr1.nil?.expt_amt_paise || 0) + (gstr1.nil?.ngsup_amt_paise || 0);
  let g1Tax = 0;
  const addItems = (items: any[], sign = 1) => {
    for (const it of items || []) {
      const det = it.itm_det || it;
      g1Taxable += sign * (det.txval_paise || 0);
      g1Tax += sign * ((det.camt_paise || 0) + (det.samt_paise || 0) + (det.iamt_paise || 0));
    }
  };
  for (const b of gstr1.b2b) addItems(b.itms);
  for (const b of gstr1.b2cl) addItems(b.itms);
  for (const e of gstr1.exp) addItems(e.itms);
  for (const s of gstr1.b2cs) {
    g1Taxable += s.txval_paise || 0;
    g1Tax += (s.camt_paise || 0) + (s.samt_paise || 0) + (s.iamt_paise || 0);
  }
  for (const n of gstr1.cdnr) addItems(n.itms, n.ntty === 'C' ? -1 : 1);
  for (const n of gstr1.cdnur) addItems(n.itms, n.ntty === 'C' ? -1 : 1);

  const g3OutTaxable =
    (gstr3b.table31.outward_taxable.txval_paise || 0) +
    (gstr3b.table31.zero_rated.txval_paise || 0) +
    (gstr3b.table31.other_outward_nil_exempt.txval_paise || 0) +
    (gstr3b.table31.non_gst_outward.txval_paise || 0);
  const g3OutTax =
    (gstr3b.table31.outward_taxable.camt_paise || 0) +
    (gstr3b.table31.outward_taxable.samt_paise || 0) +
    (gstr3b.table31.outward_taxable.iamt_paise || 0) +
    (gstr3b.table31.zero_rated.iamt_paise || 0);

  const inRows = db.prepare(`
    SELECT v.voucher_type, v.subtotal_paise, v.cgst_paise, v.sgst_paise, v.igst_paise,
      pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON pl.id = v.party_ledger_id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Purchase', 'Purchase Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
  `).all(opts.fromDate, opts.toDate) as any[];

  const inTotals = { taxable: 0, tax: 0 };
  for (const ir of inRows) {
    if (ir.voucher_type !== 'Purchase' && !isSupplierDebitNote(ir)) continue;
    const sign = isSupplierDebitNote(ir) ? -1 : 1;
    if (ir.voucher_type === 'Purchase') inTotals.taxable += ir.subtotal_paise || 0;
    inTotals.tax += sign * ((ir.cgst_paise || 0) + (ir.sgst_paise || 0) + (ir.igst_paise || 0));
  }

  const netItc =
    (gstr3b.table4.net_itc_paise.camt_paise || 0) +
    (gstr3b.table4.net_itc_paise.samt_paise || 0) +
    (gstr3b.table4.net_itc_paise.iamt_paise || 0);

  const recRows = db.prepare(`
    SELECT status, cgst_paise, sgst_paise, igst_paise, cess_paise
    FROM gstr2b_reconciliations WHERE filing_period = ?
  `).all(opts.filingPeriod) as any[];
  let imp2b = 0;
  let matched2b = 0;
  for (const r of recRows) {
    const t = (r.cgst_paise || 0) + (r.sgst_paise || 0) + (r.igst_paise || 0) + (r.cess_paise || 0);
    imp2b += t;
    if (r.status === 'matched') matched2b += t;
  }

  return {
    outward: {
      booksTaxablePaise: booksTaxable,
      booksTaxPaise: booksTax,
      gstr1TaxablePaise: g1Taxable,
      gstr1TaxPaise: g1Tax,
      gstr3bTaxablePaise: g3OutTaxable,
      gstr3bTaxPaise: g3OutTax,
      outwardDiffPaise: (booksTaxable + booksTax) - (g1Taxable + g1Tax)
    },
    inward: {
      booksPurchaseTaxablePaise: inTotals?.taxable || 0,
      booksItcPaise: inTotals?.tax || 0,
      gstr3bNetItcPaise: netItc,
      gstr2bImportedItcPaise: imp2b,
      gstr2bMatchedItcPaise: matched2b,
      itcDiffPaise: (inTotals?.tax || 0) - imp2b
    },
    dispatchQueue: outwardVoucherRows.map((r) => ({
      id: r.id,
      voucherNumber: r.voucher_number,
      voucherType: r.voucher_type,
      date: r.date,
      partyName: r.party_name,
      partyGstin: r.party_gstin,
      isInterState: Boolean(r.is_interstate),
      totalPaise: r.total_paise || 0,
      irn: r.irn || null,
      irnAckNo: r.irn_ack_no || null,
      irnAckDate: r.irn_ack_date || null,
      ewayBillNo: r.eway_bill_no || null,
      ewayBillDate: r.eway_bill_date || null,
      einvoiceEligible: (r.party_gstin || '').trim().length === 15,
      ewayEligible: (r.total_paise || 0) >= (r.is_interstate ? 5000000 : 10000000)
    }))
  };
}
