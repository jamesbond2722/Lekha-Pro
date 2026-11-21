/**
 * LekhaPro: GSTR-3B Return Preparation & Tax Set-Off Engine
 * Rule: Strictly < 300 lines.
 * Rule: All amounts in integer paise.
 */

import type { SqliteDatabase } from '../../db/types';
import type { Gstr3bSummary, Gstr3bRow } from './types';
import { getDefaultGstRegistration } from './gstMasters';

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

  const myGstin = reg ? reg.gstin : '29AABCL1234F1Z5';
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

  // 1. Compute Outward Supplies (from Sales, Credit Notes, Debit Notes)
  const outwardLines = db.prepare(`
    SELECT vgl.*, v.voucher_type
    FROM voucher_gst_lines vgl
    JOIN vouchers v ON vgl.voucher_id = v.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
  `).all(options.fromDate, options.toDate) as any[];

  for (const l of outwardLines) {
    const isCreditNote = l.voucher_type === 'Credit Note';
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

  // 2. Compute Inward Supplies & ITC (from Purchase vouchers)
  const inwardLines = db.prepare(`
    SELECT vgl.*, v.is_rcm
    FROM voucher_gst_lines vgl
    JOIN vouchers v ON vgl.voucher_id = v.id
    WHERE v.voucher_type = 'Purchase'
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
  `).all(options.fromDate, options.toDate) as any[];

  for (const l of inwardLines) {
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
  const payload = {
    gstin: summary.gstin,
    ret_period: summary.period,
    sup_details: {
      osup_det: {
        txval: Math.round(summary.table31.outward_taxable.txval_paise / 100),
        iamt: Math.round(summary.table31.outward_taxable.iamt_paise / 100),
        camt: Math.round(summary.table31.outward_taxable.camt_paise / 100),
        samt: Math.round(summary.table31.outward_taxable.samt_paise / 100),
        csamt: Math.round(summary.table31.outward_taxable.csamt_paise / 100)
      },
      isup_rev: {
        txval: Math.round(summary.table31.inward_rcm.txval_paise / 100),
        iamt: Math.round(summary.table31.inward_rcm.iamt_paise / 100),
        camt: Math.round(summary.table31.inward_rcm.camt_paise / 100),
        samt: Math.round(summary.table31.inward_rcm.samt_paise / 100),
        csamt: Math.round(summary.table31.inward_rcm.csamt_paise / 100)
      }
    },
    itc_elg: {
      itc_avl: [{
        ty: 'OTH',
        iamt: Math.round(summary.table4.itc_available_all_other.iamt_paise / 100),
        camt: Math.round(summary.table4.itc_available_all_other.camt_paise / 100),
        samt: Math.round(summary.table4.itc_available_all_other.samt_paise / 100),
        csamt: Math.round(summary.table4.itc_available_all_other.csamt_paise / 100)
      }],
      itc_net: {
        iamt: Math.round(summary.table4.net_itc_paise.iamt_paise / 100),
        camt: Math.round(summary.table4.net_itc_paise.camt_paise / 100),
        samt: Math.round(summary.table4.net_itc_paise.samt_paise / 100),
        csamt: Math.round(summary.table4.net_itc_paise.csamt_paise / 100)
      }
    }
  };

  return JSON.stringify(payload, null, 2);
}
