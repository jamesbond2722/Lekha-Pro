/**
 * LekhaPro: GSTR-1 Return Preparation & JSON Export Engine
 * Rule: Strictly < 300 lines.
 * Rule: Money in integer paise, export formatted per GST Offline Tool Schema.
 */

import type { SqliteDatabase } from '../../db/types';
import type { Gstr1Summary, Gstr1B2bInvoice, Gstr1HsnItem } from './types';
import { getDefaultGstRegistration } from './gstMasters';
import { serializeGstr1Json, resolveVoucherGstLines, buildDocSummaryRows } from './gstr1ExportHelper';

const B2CL_THRESHOLD_PAISE = 25000000; // Rs 2.5 Lakh

export function generateGstr1Summary(
  db: SqliteDatabase,
  options: { gstin?: string; filingPeriod: string; fromDate: string; toDate: string }
): Gstr1Summary {
  const reg = options.gstin
    ? db.prepare('SELECT * FROM company_gst_registrations WHERE gstin = ?').get(options.gstin) as any
    : getDefaultGstRegistration(db);
  const companySettings = db.prepare('SELECT gstin, state_code FROM settings LIMIT 1').get() as any;
  const myGstin = reg?.gstin || companySettings?.gstin || '';

  const vouchers = db.prepare(`
    SELECT v.id, v.voucher_number, v.date, v.voucher_type, v.total_paise,
      v.subtotal_paise, v.cgst_paise, v.sgst_paise, v.igst_paise,
      v.is_interstate, v.is_rcm, v.place_of_supply,
      pl.id AS party_id, pl.name AS party_name, pl.gstin AS party_gstin, pl.state_code AS party_state_code,
      pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ?
      AND v.is_cancelled = 0 AND v.is_optional = 0
    ORDER BY v.date ASC, v.voucher_number ASC
  `).all(options.fromDate, options.toDate) as any[];

  const b2bInvoices: Gstr1B2bInvoice[] = [];
  const b2clInvoices: any[] = [];
  const cdnrNotes: any[] = [];
  const cdnurNotes: any[] = [];
  const expInvoices: any[] = [];
  const nilSummary = { nil_amt_paise: 0, expt_amt_paise: 0, ngsup_amt_paise: 0 };
  const b2csMap = new Map<string, { pos: string; rate_bp: number; txval_paise: number; iamt_paise: number; camt_paise: number; samt_paise: number; csamt_paise: number }>();
  const hsnMap = new Map<string, Gstr1HsnItem>();

  for (const v of vouchers) {
    // Exclude supplier Debit Notes (Purchase Returns issued to Sundry Creditors) from outward GSTR-1
    if (v.voucher_type === 'Debit Note') {
      const grpLower = String(v.party_group_name || '').toLowerCase();
      if (v.party_group_nature === 'Liability' || grpLower.includes('creditor')) {
        continue;
      }
    }
    const gstLines = resolveVoucherGstLines(db, v);
    const partyGstin = (v.party_gstin || '').trim();
    const hasGstin = partyGstin.length === 15;
    const pos = (v.place_of_supply || v.party_state_code || partyGstin.slice(0, 2) || reg?.state_code || companySettings?.state_code || '29').padStart(2, '0');
    const sign = (v.voucher_type === 'Credit Note' || v.voucher_type === 'Sales Return') ? -1 : 1;

    // 1. Aggregate HSN Summary (Table 12)
    for (const gl of gstLines) {
      const hsnCode = gl.hsn || '9999';
      if (!hsnMap.has(hsnCode)) {
        hsnMap.set(hsnCode, {
          num: hsnMap.size + 1,
          hsn_sc: hsnCode,
          desc: gl.desc || 'Goods / Services',
          uqc: gl.uqc || 'NOS',
          qty_milli: 0,
          val_paise: 0,
          txval_paise: 0,
          iamt_paise: 0,
          camt_paise: 0,
          samt_paise: 0,
          csamt_paise: 0
        });
      }
      const hEntry = hsnMap.get(hsnCode)!;
      hEntry.qty_milli += sign * (gl.qty_milli || 1000);
      hEntry.txval_paise += sign * (gl.taxable_paise || 0);
      hEntry.iamt_paise += sign * (gl.igst_paise || 0);
      hEntry.camt_paise += sign * (gl.cgst_paise || 0);
      hEntry.samt_paise += sign * (gl.sgst_paise || 0);
      hEntry.csamt_paise += sign * (gl.cess_paise || 0);
      hEntry.val_paise += sign * ((gl.taxable_paise || 0) + (gl.igst_paise || 0) + (gl.cgst_paise || 0) + (gl.sgst_paise || 0) + (gl.cess_paise || 0));
    }

    // 2. Table 8: Nil / Exempt / Non-GST lines
    const taxableLines: any[] = [];
    for (const gl of gstLines) {
      const st = gl.supply_type;
      if (st === 'NIL' || st === 'EXEMPT' || st === 'NON_GST') {
        const amt = sign * (gl.taxable_paise || 0);
        if (st === 'EXEMPT') nilSummary.expt_amt_paise += amt;
        else if (st === 'NON_GST') nilSummary.ngsup_amt_paise += amt;
        else nilSummary.nil_amt_paise += amt;
      } else {
        taxableLines.push(gl);
      }
    }
    if (taxableLines.length === 0) continue;

    // 3. Table 9B: Credit / Sales Return / Outward Debit Notes (CDNR / CDNUR)
    if (v.voucher_type === 'Credit Note' || v.voucher_type === 'Sales Return' || v.voucher_type === 'Debit Note') {
      const noteItems = taxableLines.map((gl) => ({
        rt: (gl.rate_bp || 0) / 100,
        txval_paise: gl.taxable_paise,
        iamt_paise: gl.igst_paise,
        camt_paise: gl.cgst_paise,
        samt_paise: gl.sgst_paise
      }));
      const baseNote = {
        nt_num: v.voucher_number,
        nt_dt: v.date,
        ntty: (v.voucher_type === 'Credit Note' || v.voucher_type === 'Sales Return') ? 'C' : 'D',
        party_name: v.party_name || 'Customer',
        val_paise: v.total_paise,
        pos,
        rchrg: v.is_rcm ? 'Y' : 'N',
        itms: noteItems
      };
      if (hasGstin) cdnrNotes.push({ ctin: partyGstin, ...baseNote });
      else cdnurNotes.push(baseNote);
      continue;
    }

    // 4. Table 6A: Exports
    const exportLine = taxableLines.find((gl) => gl.supply_type === 'EXPWP' || gl.supply_type === 'EXPWOP');
    if (exportLine || pos === '96' || pos === '97') {
      expInvoices.push({
        exp_typ: exportLine?.supply_type || (v.igst_paise > 0 ? 'EXPWP' : 'EXPWOP'),
        party_name: v.party_name || 'Overseas Buyer',
        inum: v.voucher_number,
        idt: v.date,
        val_paise: v.total_paise,
        itms: taxableLines.map((gl) => ({
          rt: (gl.rate_bp || 0) / 100,
          txval_paise: gl.taxable_paise,
          iamt_paise: gl.igst_paise
        }))
      });
      continue;
    }

    // 5. Table 4: B2B (Registered / SEZ) vs Table 5 (B2CL) vs Table 7 (B2CS)
    if (hasGstin) {
      const sezLine = taxableLines.find((gl) => gl.supply_type === 'SEZWP' || gl.supply_type === 'SEZWOP');
      b2bInvoices.push({
        ctin: partyGstin,
        cname: v.party_name,
        inum: v.voucher_number,
        idt: v.date,
        val: v.total_paise / 100,
        val_paise: v.total_paise,
        pos,
        rchrg: v.is_rcm ? 'Y' : 'N',
        inv_typ: (sezLine?.supply_type as any) || 'R',
        itms: taxableLines.map((gl, idx) => ({
          num: idx + 1,
          itm_det: {
            rt: (gl.rate_bp || 0) / 100,
            rate_bp: gl.rate_bp || 0,
            txval_paise: gl.taxable_paise,
            iamt_paise: gl.igst_paise,
            camt_paise: gl.cgst_paise,
            samt_paise: gl.sgst_paise,
            csamt_paise: gl.cess_paise || 0
          }
        }))
      });
    } else if (v.is_interstate === 1 && v.total_paise > B2CL_THRESHOLD_PAISE) {
      b2clInvoices.push({
        pos,
        party_name: v.party_name || 'Unregistered Buyer',
        inum: v.voucher_number,
        idt: v.date,
        val_paise: v.total_paise,
        itms: taxableLines.map((gl) => ({
          rt: (gl.rate_bp || 0) / 100,
          txval_paise: gl.taxable_paise,
          iamt_paise: gl.igst_paise
        }))
      });
    } else {
      for (const gl of taxableLines) {
        const key = `${pos}_${gl.rate_bp || 0}`;
        if (!b2csMap.has(key)) {
          b2csMap.set(key, { pos, rate_bp: gl.rate_bp || 0, txval_paise: 0, iamt_paise: 0, camt_paise: 0, samt_paise: 0, csamt_paise: 0 });
        }
        const b2csRow = b2csMap.get(key)!;
        b2csRow.txval_paise += gl.taxable_paise;
        b2csRow.iamt_paise += gl.igst_paise;
        b2csRow.camt_paise += gl.cgst_paise;
        b2csRow.samt_paise += gl.sgst_paise;
        b2csRow.csamt_paise += gl.cess_paise || 0;
      }
    }
  }

  const docRows = buildDocSummaryRows(db, options.fromDate, options.toDate);
  return {
    gstin: myGstin,
    fp: options.filingPeriod,
    b2b: b2bInvoices,
    b2cl: b2clInvoices,
    b2cs: Array.from(b2csMap.values()),
    cdnr: cdnrNotes,
    cdnur: cdnurNotes,
    exp: expInvoices,
    nil: nilSummary,
    hsn: { data: Array.from(hsnMap.values()) },
    doc_issue: { doc_det: docRows }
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
  for (const n of summary.cdnr || []) {
    if (!n.ctin || n.ctin.length !== 15) {
      errors.push({ invoiceNo: n.nt_num, error: `Invalid GSTIN "${n.ctin}" for registered Note.` });
    }
  }
  return errors;
}

export function exportGstr1Json(summary: Gstr1Summary): string {
  return serializeGstr1Json(summary);
}
