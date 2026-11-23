/**
 * LekhaPro: GSTR-1 Return Preparation & JSON Export Engine
 * Rule: Strictly < 300 lines.
 * Rule: Money in integer paise, export formatted per GST Offline Tool Schema.
 */

import type { SqliteDatabase } from '../../db/types';
import type { Gstr1Summary, Gstr1B2bInvoice, Gstr1HsnItem } from './types';
import { getDefaultGstRegistration } from './gstMasters';

export function generateGstr1Summary(
  db: SqliteDatabase,
  options: {
    gstin?: string;
    filingPeriod: string; // e.g. "042026"
    fromDate: string;
    toDate: string;
  }
): Gstr1Summary {
  const reg = options.gstin
    ? db.prepare('SELECT * FROM company_gst_registrations WHERE gstin = ?').get(options.gstin) as any
    : getDefaultGstRegistration(db);

  const myGstin = reg ? reg.gstin : '29AABCL1234F1Z5';

  // 1. Fetch all Outward (Sales, Credit Note, Debit Note) vouchers
  const vouchers = db.prepare(`
    SELECT
      v.id, v.voucher_number, v.date, v.voucher_type, v.total_paise,
      v.is_interstate, v.is_rcm, v.place_of_supply,
      pl.id AS party_id, pl.name AS party_name, pl.gstin AS party_gstin,
      pl.state_code AS party_state_code
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY v.date ASC, v.voucher_number ASC
  `).all(options.fromDate, options.toDate) as any[];

  const b2bInvoices: Gstr1B2bInvoice[] = [];
  const b2clInvoices: any[] = [];
  const b2csMap = new Map<string, { pos: string; rate_bp: number; txval_paise: number; iamt_paise: number; camt_paise: number; samt_paise: number; csamt_paise: number }>();
  const hsnMap = new Map<string, Gstr1HsnItem>();

  let minVchNo = '';
  let maxVchNo = '';
  const totalDocs = vouchers.length;

  for (const v of vouchers) {
    if (!minVchNo) minVchNo = v.voucher_number;
    maxVchNo = v.voucher_number;

    const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC').all(v.id) as any[];
    const partyGstin = (v.party_gstin || '').trim();
    const hasGstin = partyGstin.length === 15;
    const pos = (v.place_of_supply || v.party_state_code || partyGstin.slice(0, 2) || reg?.state_code || '29').padStart(2, '0');

    // Aggregate HSN
    for (const gl of gstLines) {
      const hsnCode = gl.hsn || '9999';
      if (!hsnMap.has(hsnCode)) {
        hsnMap.set(hsnCode, {
          num: hsnMap.size + 1,
          hsn_sc: hsnCode,
          desc: 'Goods / Services',
          uqc: 'NOS',
          qty_milli: 1000,
          val_paise: 0,
          txval_paise: 0,
          iamt_paise: 0,
          camt_paise: 0,
          samt_paise: 0,
          csamt_paise: 0
        });
      }
      const hEntry = hsnMap.get(hsnCode)!;
      hEntry.txval_paise += gl.taxable_paise;
      hEntry.iamt_paise += gl.igst_paise;
      hEntry.camt_paise += gl.cgst_paise;
      hEntry.samt_paise += gl.sgst_paise;
      hEntry.csamt_paise += gl.cess_paise;
      hEntry.val_paise += (gl.taxable_paise + gl.igst_paise + gl.cgst_paise + gl.sgst_paise + gl.cess_paise);
    }

    if (hasGstin) {
      // Table B2B
      b2bInvoices.push({
        ctin: partyGstin,
        cname: v.party_name,
        inum: v.voucher_number,
        idt: v.date,
        val: v.total_paise / 100,
        val_paise: v.total_paise,
        pos,
        rchrg: v.is_rcm ? 'Y' : 'N',
        inv_typ: 'R',
        itms: gstLines.map((gl, idx) => ({
          num: idx + 1,
          itm_det: {
            rt: gl.rate_bp / 100,
            rate_bp: gl.rate_bp,
            txval_paise: gl.taxable_paise,
            iamt_paise: gl.igst_paise,
            camt_paise: gl.cgst_paise,
            samt_paise: gl.sgst_paise,
            csamt_paise: gl.cess_paise
          }
        }))
      });
    } else {
      // Unregistered B2C
      const isInterState = v.is_interstate === 1;
      if (isInterState && v.total_paise > 25000000) {
        // Table B2CL
        b2clInvoices.push({
          pos,
          inum: v.voucher_number,
          idt: v.date,
          val_paise: v.total_paise,
          itms: gstLines.map((gl) => ({
            rt: gl.rate_bp / 100,
            txval_paise: gl.taxable_paise,
            iamt_paise: gl.igst_paise
          }))
        });
      } else {
        // Table B2CS (Grouped by POS + Rate)
        for (const gl of gstLines) {
          const key = `${pos}_${gl.rate_bp}`;
          if (!b2csMap.has(key)) {
            b2csMap.set(key, { pos, rate_bp: gl.rate_bp, txval_paise: 0, iamt_paise: 0, camt_paise: 0, samt_paise: 0, csamt_paise: 0 });
          }
          const b2csRow = b2csMap.get(key)!;
          b2csRow.txval_paise += gl.taxable_paise;
          b2csRow.iamt_paise += gl.igst_paise;
          b2csRow.camt_paise += gl.cgst_paise;
          b2csRow.samt_paise += gl.sgst_paise;
          b2csRow.csamt_paise += gl.cess_paise;
        }
      }
    }
  }

  return {
    gstin: myGstin,
    fp: options.filingPeriod,
    b2b: b2bInvoices,
    b2cl: b2clInvoices,
    b2cs: Array.from(b2csMap.values()),
    cdnr: [],
    cdnur: [],
    exp: [],
    nil: { nil_amt_paise: 0, expt_amt_paise: 0, ngsup_amt_paise: 0 },
    hsn: { data: Array.from(hsnMap.values()) },
    doc_issue: {
      doc_det: [{
        doc_num: 1,
        doc_typ: 'Invoices for outward supply',
        from: minVchNo || '1',
        to: maxVchNo || '1',
        totnum: totalDocs,
        canc: 0,
        net_issue: totalDocs
      }]
    }
  };
}

export function validateGstr1(summary: Gstr1Summary): Array<{ invoiceNo: string; error: string }> {
  const errors: Array<{ invoiceNo: string; error: string }> = [];

  for (const inv of summary.b2b) {
    if (!inv.ctin || inv.ctin.length !== 15) {
      errors.push({ invoiceNo: inv.inum, error: `Invalid GSTIN "${inv.ctin}" for B2B invoice.` });
    }
    if (!inv.itms || inv.itms.length === 0) {
      errors.push({ invoiceNo: inv.inum, error: 'Invoice has no GST tax line items.' });
    }
  }

  return errors;
}

export function exportGstr1Json(summary: Gstr1Summary): string {
  // Format into standard GST Offline Utility JSON structure
  const formatted = {
    gstin: summary.gstin,
    fp: summary.fp,
    b2b: summary.b2b.map((inv) => ({
      ctin: inv.ctin,
      inv: [{
        inum: inv.inum,
        idt: inv.idt,
        val: Math.round(inv.val_paise / 100),
        pos: inv.pos,
        rchrg: inv.rchrg,
        inv_typ: inv.inv_typ,
        itms: inv.itms.map((it) => ({
          num: it.num,
          itm_det: {
            rt: it.itm_det.rt,
            txval: Math.round(it.itm_det.txval_paise / 100),
            iamt: Math.round(it.itm_det.iamt_paise / 100),
            camt: Math.round(it.itm_det.camt_paise / 100),
            samt: Math.round(it.itm_det.samt_paise / 100),
            csamt: Math.round(it.itm_det.csamt_paise / 100)
          }
        }))
      }]
    })),
    hsn: {
      data: summary.hsn.data.map((h) => ({
        num: h.num,
        hsn_sc: h.hsn_sc,
        desc: h.desc,
        uqc: h.uqc,
        qty: Math.round(h.qty_milli / 1000),
        val: Math.round(h.val_paise / 100),
        txval: Math.round(h.txval_paise / 100),
        iamt: Math.round(h.iamt_paise / 100),
        camt: Math.round(h.camt_paise / 100),
        samt: Math.round(h.samt_paise / 100),
        csamt: Math.round(h.csamt_paise / 100)
      }))
    }
  };

  return JSON.stringify(formatted, null, 2);
}
