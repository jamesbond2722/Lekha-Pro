/**
 * LekhaPro: GSTR-3B Return Preparation & Tax Set-Off Engine
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise.
 */

import type { SqliteDatabase } from '../../db/types';
import type { Gstr3bSummary, Gstr3bRow } from './types';
import { getDefaultGstRegistration } from './gstMasters';
import { serializeGstr3bJson } from './gstr3bExportHelper';
import { normalizeGstr3bGroupedRows } from './voucherGstAttribution';

function emptyRow(): Gstr3bRow {
  return { txval_paise: 0, iamt_paise: 0, camt_paise: 0, samt_paise: 0, csamt_paise: 0 };
}

export function generateGstr3bSummary(
  db: SqliteDatabase,
  options: {
    gstin?: string;
    period?: string;
    filingPeriod?: string;
    fromDate: string;
    toDate: string;
  }
): Gstr3bSummary {
  const reg = options.gstin
    ? db.prepare('SELECT * FROM company_gst_registrations WHERE gstin = ?').get(options.gstin) as any
    : getDefaultGstRegistration(db);
  const companySettings = db.prepare('SELECT gstin FROM settings LIMIT 1').get() as any;

  const myGstin = reg?.gstin || companySettings?.gstin || '';
  const period = options.period || options.filingPeriod || '042026';

  const table31 = {
    outward_taxable: emptyRow(),
    zero_rated: emptyRow(),
    other_outward_nil_exempt: emptyRow(),
    inward_rcm: emptyRow(),
    non_gst_outward: emptyRow()
  };

  const table4 = {
    itc_available_import_goods: emptyRow(),
    itc_available_import_services: emptyRow(),
    itc_available_rcm: emptyRow(),
    itc_available_isd: emptyRow(),
    itc_available_all_other: emptyRow(),
    itc_reversed_rule_42_43: emptyRow(),
    itc_reversed_others: emptyRow(),
    net_itc_paise: emptyRow(),
    ineligible_17_5: emptyRow()
  };

  const isSupplierDebitNote = (r: any) =>
    r.voucher_type === 'Purchase Return' ||
    (r.voucher_type === 'Debit Note' &&
      (r.party_group_nature === 'Liability' || String(r.party_group_name || '').toLowerCase().includes('creditor')));

  // 1. Compute Outward Supplies (Sales, Credit Notes, Sales Return, and outward-only Debit Notes)
  const rawOutwardLines = db.prepare(`
    SELECT vgl.*, v.voucher_type, v.cgst_paise AS v_cgst_paise, v.sgst_paise AS v_sgst_paise,
           v.igst_paise AS v_igst_paise, v.total_paise AS v_total_paise, v.is_interstate, v.is_rcm,
           pl.gstin AS party_gstin, pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM voucher_gst_lines vgl
    JOIN vouchers v ON vgl.voucher_id = v.id
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
  `).all(options.fromDate, options.toDate) as any[];
  const outwardLines = normalizeGstr3bGroupedRows(rawOutwardLines);

  for (const l of outwardLines) {
    if (isSupplierDebitNote(l)) continue;
    const isCreditNote = l.voucher_type === 'Credit Note' || l.voucher_type === 'Sales Return';
    const sign = isCreditNote ? -1 : 1;
    const tx = l.taxable_paise * sign;
    const igst = l.igst_paise * sign;
    const cgst = l.cgst_paise * sign;
    const sgst = l.sgst_paise * sign;
    const cess = l.cess_paise * sign;

    if (l.supply_type === 'EXPWP' || l.supply_type === 'EXPWOP' || l.supply_type === 'SEZWP' || l.supply_type === 'SEZWOP') {
      table31.zero_rated.txval_paise += tx;
      table31.zero_rated.iamt_paise += igst;
      table31.zero_rated.csamt_paise += cess;
    } else if (l.supply_type === 'NIL' || l.supply_type === 'EXEMPT') {
      table31.other_outward_nil_exempt.txval_paise += tx;
    } else if (l.supply_type === 'NON_GST') {
      table31.non_gst_outward.txval_paise += tx;
    } else {
      // 3.1(a) Outward Taxable
      table31.outward_taxable.txval_paise += tx;
      table31.outward_taxable.iamt_paise += igst;
      table31.outward_taxable.camt_paise += cgst;
      table31.outward_taxable.samt_paise += sgst;
      table31.outward_taxable.csamt_paise += cess;
    }
  }

  // Fallback for regular vouchers that have header GST columns without voucher_gst_lines
  const fallbackOutward = db.prepare(`
    SELECT v.voucher_type, v.subtotal_paise, v.cgst_paise, v.sgst_paise, v.igst_paise,
           pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ? AND v.is_cancelled = 0 AND v.is_optional = 0
      AND NOT EXISTS (SELECT 1 FROM voucher_gst_lines vgl WHERE vgl.voucher_id = v.id)
  `).all(options.fromDate, options.toDate) as any[];
  for (const fv of fallbackOutward) {
    if (isSupplierDebitNote(fv)) continue;
    const sign = (fv.voucher_type === 'Credit Note' || fv.voucher_type === 'Sales Return') ? -1 : 1;
    table31.outward_taxable.txval_paise += (fv.subtotal_paise || 0) * sign;
    table31.outward_taxable.camt_paise += (fv.cgst_paise || 0) * sign;
    table31.outward_taxable.samt_paise += (fv.sgst_paise || 0) * sign;
    table31.outward_taxable.iamt_paise += (fv.igst_paise || 0) * sign;
  }

  // 2. Compute Inward Supplies, ITC & Purchase Return / Supplier Debit Note Reversals
  const rawInwardLines = db.prepare(`
    SELECT vgl.*, v.is_rcm, v.voucher_type, v.cgst_paise AS v_cgst_paise, v.sgst_paise AS v_sgst_paise,
           v.igst_paise AS v_igst_paise, v.total_paise AS v_total_paise, v.is_interstate,
           pl.gstin AS party_gstin, pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM voucher_gst_lines vgl
    JOIN vouchers v ON vgl.voucher_id = v.id
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Purchase', 'Purchase Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
  `).all(options.fromDate, options.toDate) as any[];
  const inwardLines = normalizeGstr3bGroupedRows(rawInwardLines);

  for (const l of inwardLines) {
    if (l.voucher_type !== 'Purchase' && !isSupplierDebitNote(l)) continue;
    if (isSupplierDebitNote(l)) {
      table4.itc_reversed_others.iamt_paise += l.igst_paise;
      table4.itc_reversed_others.camt_paise += l.cgst_paise;
      table4.itc_reversed_others.samt_paise += l.sgst_paise;
      table4.itc_reversed_others.csamt_paise += l.cess_paise;
      continue;
    }
    if (l.is_rcm || l.supply_type === 'RCM') {
      // 3.1(d) Inward RCM liability
      table31.inward_rcm.txval_paise += l.taxable_paise;
      table31.inward_rcm.iamt_paise += l.igst_paise;
      table31.inward_rcm.camt_paise += l.cgst_paise;
      table31.inward_rcm.samt_paise += l.sgst_paise;
      table31.inward_rcm.csamt_paise += l.cess_paise;

      // 4(A)(3) RCM ITC Available
      table4.itc_available_rcm.iamt_paise += l.igst_paise;
      table4.itc_available_rcm.camt_paise += l.cgst_paise;
      table4.itc_available_rcm.samt_paise += l.sgst_paise;
      table4.itc_available_rcm.csamt_paise += l.cess_paise;
    } else if (l.itc_class === 'ineligible_17_5') {
      table4.ineligible_17_5.iamt_paise += l.igst_paise;
      table4.ineligible_17_5.camt_paise += l.cgst_paise;
      table4.ineligible_17_5.samt_paise += l.sgst_paise;
      table4.ineligible_17_5.csamt_paise += l.cess_paise;
    } else if (l.itc_class === 'reversed') {
      table4.itc_reversed_others.iamt_paise += l.igst_paise;
      table4.itc_reversed_others.camt_paise += l.cgst_paise;
      table4.itc_reversed_others.samt_paise += l.sgst_paise;
      table4.itc_reversed_others.csamt_paise += l.cess_paise;
    } else {
      // 4(A)(5) All Other ITC
      table4.itc_available_all_other.iamt_paise += l.igst_paise;
      table4.itc_available_all_other.camt_paise += l.cgst_paise;
      table4.itc_available_all_other.samt_paise += l.sgst_paise;
      table4.itc_available_all_other.csamt_paise += l.cess_paise;
    }
  }

  const fallbackInward = db.prepare(`
    SELECT v.voucher_type, v.subtotal_paise, v.cgst_paise, v.sgst_paise, v.igst_paise, v.is_rcm,
           pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Purchase', 'Purchase Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
      AND NOT EXISTS (SELECT 1 FROM voucher_gst_lines vgl WHERE vgl.voucher_id = v.id)
  `).all(options.fromDate, options.toDate) as any[];
  for (const fi of fallbackInward) {
    if (fi.voucher_type !== 'Purchase' && !isSupplierDebitNote(fi)) continue;
    if (isSupplierDebitNote(fi)) {
      table4.itc_reversed_others.camt_paise += fi.cgst_paise || 0;
      table4.itc_reversed_others.samt_paise += fi.sgst_paise || 0;
      table4.itc_reversed_others.iamt_paise += fi.igst_paise || 0;
    } else if (fi.is_rcm) {
      table31.inward_rcm.txval_paise += fi.subtotal_paise || 0;
      table31.inward_rcm.camt_paise += fi.cgst_paise || 0;
      table31.inward_rcm.samt_paise += fi.sgst_paise || 0;
      table31.inward_rcm.iamt_paise += fi.igst_paise || 0;

      table4.itc_available_rcm.camt_paise += fi.cgst_paise || 0;
      table4.itc_available_rcm.samt_paise += fi.sgst_paise || 0;
      table4.itc_available_rcm.iamt_paise += fi.igst_paise || 0;
    } else {
      table4.itc_available_all_other.camt_paise += fi.cgst_paise || 0;
      table4.itc_available_all_other.samt_paise += fi.sgst_paise || 0;
      table4.itc_available_all_other.iamt_paise += fi.igst_paise || 0;
    }
  }

  // Compute Net ITC: 4(C) = 4(A) - 4(B)
  const totalAvailableItc = {
    iamt_paise: table4.itc_available_rcm.iamt_paise + table4.itc_available_all_other.iamt_paise,
    camt_paise: table4.itc_available_rcm.camt_paise + table4.itc_available_all_other.camt_paise,
    samt_paise: table4.itc_available_rcm.samt_paise + table4.itc_available_all_other.samt_paise,
    csamt_paise: table4.itc_available_rcm.csamt_paise + table4.itc_available_all_other.csamt_paise
  };

  table4.net_itc_paise = {
    txval_paise: 0,
    iamt_paise: Math.max(0, totalAvailableItc.iamt_paise - table4.itc_reversed_others.iamt_paise),
    camt_paise: Math.max(0, totalAvailableItc.camt_paise - table4.itc_reversed_others.camt_paise),
    samt_paise: Math.max(0, totalAvailableItc.samt_paise - table4.itc_reversed_others.samt_paise),
    csamt_paise: Math.max(0, totalAvailableItc.csamt_paise - table4.itc_reversed_others.csamt_paise)
  };

  // 3. Tax Set-Off Simulation (Table 6.1)
  const totalLiability: Gstr3bRow = {
    txval_paise: table31.outward_taxable.txval_paise + table31.inward_rcm.txval_paise,
    iamt_paise: table31.outward_taxable.iamt_paise + table31.inward_rcm.iamt_paise,
    camt_paise: table31.outward_taxable.camt_paise + table31.inward_rcm.camt_paise,
    samt_paise: table31.outward_taxable.samt_paise + table31.inward_rcm.samt_paise,
    csamt_paise: table31.outward_taxable.csamt_paise + table31.inward_rcm.csamt_paise
  };

  // Paid by ITC
  const paidByItc: Gstr3bRow = {
    txval_paise: 0,
    iamt_paise: Math.min(totalLiability.iamt_paise, table4.net_itc_paise.iamt_paise),
    camt_paise: Math.min(totalLiability.camt_paise, table4.net_itc_paise.camt_paise),
    samt_paise: Math.min(totalLiability.samt_paise, table4.net_itc_paise.samt_paise),
    csamt_paise: Math.min(totalLiability.csamt_paise, table4.net_itc_paise.csamt_paise)
  };

  const paidInCash: Gstr3bRow = {
    txval_paise: 0,
    iamt_paise: totalLiability.iamt_paise - paidByItc.iamt_paise,
    camt_paise: totalLiability.camt_paise - paidByItc.camt_paise,
    samt_paise: totalLiability.samt_paise - paidByItc.samt_paise,
    csamt_paise: totalLiability.csamt_paise - paidByItc.csamt_paise
  };

  return {
    gstin: myGstin,
    period,
    table31,
    table4,
    table5: {
      interstate_nil_exempt_paise: 0,
      intrastate_nil_exempt_paise: 0
    },
    setOff: {
      liability: totalLiability,
      paidByItc,
      paidInCash
    }
  };
}

export function exportGstr3bJson(summary: Gstr3bSummary): string {
  return serializeGstr3bJson(summary);
}
