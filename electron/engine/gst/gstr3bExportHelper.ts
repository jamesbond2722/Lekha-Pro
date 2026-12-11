import type { Gstr3bSummary } from './types';

function toRs(paise: number): number {
  return Number(((paise || 0) / 100).toFixed(2));
}

export function serializeGstr3bJson(summary: Gstr3bSummary): string {
  const payload = {
    gstin: summary.gstin,
    ret_period: summary.period,
    sup_details: {
      osup_det: {
        txval: toRs(summary.table31.outward_taxable.txval_paise),
        iamt: toRs(summary.table31.outward_taxable.iamt_paise),
        camt: toRs(summary.table31.outward_taxable.camt_paise),
        samt: toRs(summary.table31.outward_taxable.samt_paise),
        csamt: toRs(summary.table31.outward_taxable.csamt_paise)
      },
      isup_rev: {
        txval: toRs(summary.table31.inward_rcm.txval_paise),
        iamt: toRs(summary.table31.inward_rcm.iamt_paise),
        camt: toRs(summary.table31.inward_rcm.camt_paise),
        samt: toRs(summary.table31.inward_rcm.samt_paise),
        csamt: toRs(summary.table31.inward_rcm.csamt_paise)
      }
    },
    itc_elg: {
      itc_avl: [{
        ty: 'OTH',
        iamt: toRs(summary.table4.itc_available_all_other.iamt_paise),
        camt: toRs(summary.table4.itc_available_all_other.camt_paise),
        samt: toRs(summary.table4.itc_available_all_other.samt_paise),
        csamt: toRs(summary.table4.itc_available_all_other.csamt_paise)
      }],
      itc_rev: [{
        ty: 'OTH',
        iamt: toRs(summary.table4.itc_reversed_others.iamt_paise),
        camt: toRs(summary.table4.itc_reversed_others.camt_paise),
        samt: toRs(summary.table4.itc_reversed_others.samt_paise),
        csamt: toRs(summary.table4.itc_reversed_others.csamt_paise)
      }],
      itc_net: {
        iamt: toRs(summary.table4.net_itc_paise.iamt_paise),
        camt: toRs(summary.table4.net_itc_paise.camt_paise),
        samt: toRs(summary.table4.net_itc_paise.samt_paise),
        csamt: toRs(summary.table4.net_itc_paise.csamt_paise)
      }
    }
  };
  return JSON.stringify(payload, null, 2);
}
