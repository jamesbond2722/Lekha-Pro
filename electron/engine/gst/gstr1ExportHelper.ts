import type { SqliteDatabase } from '../../db/types';
import type { Gstr1Summary } from './types';
import { classifySupplyType } from './voucherGstEngine';
import { attributeHeaderTaxToLines } from './voucherGstAttribution';

function toRupees(paise: number): number {
  return Number(((paise || 0) / 100).toFixed(2));
}

export function resolveVoucherGstLines(db: SqliteDatabase, v: any): any[] {
  const gstLines = db.prepare('SELECT * FROM voucher_gst_lines WHERE voucher_id = ? ORDER BY line_no ASC').all(v.id) as any[];
  const movs = db.prepare(`
    SELECT sm.amount_paise AS taxable_paise, sm.gst_rate_percent, sm.cgst_paise, sm.sgst_paise, sm.igst_paise, sm.qty_milli,
      si.hsn_code AS hsn, si.name AS item_name, u.symbol AS unit_symbol
    FROM stock_movements sm
    LEFT JOIN stock_items si ON sm.item_id = si.id
    LEFT JOIN units u ON si.unit_id = u.id
    WHERE sm.voucher_id = ? ORDER BY sm.voucher_entry_index ASC
  `).all(v.id) as any[];

  const defaultSupplyType = classifySupplyType({
    partyGstin: v.party_gstin,
    isInterState: Boolean(v.is_interstate),
    invoiceValuePaise: v.total_paise || 0,
    isRcm: Boolean(v.is_rcm)
  });
  const headerTax = {
    cgstPaise: v.cgst_paise || 0,
    sgstPaise: v.sgst_paise || 0,
    igstPaise: v.igst_paise || 0
  };

  if (gstLines.length > 0) {
    const merged = gstLines.map((gl, idx) => {
      const m = movs[idx] || movs.find((x) => (x.hsn || '') === (gl.hsn || ''));
      return {
        ...gl,
        desc: m?.item_name || gl.desc || 'Goods / Services',
        qty_milli: m?.qty_milli ?? gl.qty_milli ?? 1000,
        uqc: m?.unit_symbol ? String(m.unit_symbol).toUpperCase().slice(0, 3) : gl.uqc || 'NOS'
      };
    });
    return attributeHeaderTaxToLines(merged, headerTax, defaultSupplyType);
  }

  if (movs.length > 0) {
    const mapped = movs.map((m) => ({
      hsn: m.hsn || '9999',
      desc: m.item_name || 'Goods / Services',
      qty_milli: m.qty_milli || 1000,
      uqc: m.unit_symbol ? String(m.unit_symbol).toUpperCase().slice(0, 3) : 'NOS',
      rate_bp: (m.gst_rate_percent || 0) * 100,
      taxable_paise: m.taxable_paise || 0,
      cgst_paise: m.cgst_paise || 0,
      sgst_paise: m.sgst_paise || 0,
      igst_paise: m.igst_paise || 0,
      cess_paise: 0,
      supply_type: (m.gst_rate_percent || 0) === 0 ? 'NIL' : undefined
    }));
    return attributeHeaderTaxToLines(mapped, headerTax, defaultSupplyType);
  }

  if ((v.subtotal_paise || 0) > 0) {
    const hasTax = (v.cgst_paise || 0) + (v.sgst_paise || 0) + (v.igst_paise || 0) > 0;
    const inferredRateBp = hasTax && v.subtotal_paise > 0
      ? Math.round((((v.cgst_paise + v.sgst_paise + v.igst_paise) * 10000) / v.subtotal_paise))
      : 0;
    return [{
      hsn: '9999',
      desc: 'Services / Goods',
      qty_milli: 1000,
      rate_bp: inferredRateBp,
      taxable_paise: v.subtotal_paise || 0,
      cgst_paise: v.cgst_paise || 0,
      sgst_paise: v.sgst_paise || 0,
      igst_paise: v.igst_paise || 0,
      cess_paise: 0,
      supply_type: hasTax ? undefined : 'NIL'
    }];
  }
  return [];
}

export function buildDocSummaryRows(db: SqliteDatabase, fromDate: string, toDate: string) {
  const allOutward = db.prepare(`
    SELECT v.voucher_type, v.voucher_number, v.is_cancelled,
           pg.nature AS party_group_nature, pg.name AS party_group_name
    FROM vouchers v
    LEFT JOIN ledgers pl ON v.party_ledger_id = pl.id
    LEFT JOIN account_groups pg ON pl.group_id = pg.id
    WHERE v.voucher_type IN ('Sales', 'Credit Note', 'Sales Return', 'Debit Note')
      AND v.date >= ? AND v.date <= ? AND v.is_optional = 0
    ORDER BY v.date ASC, v.voucher_number ASC
  `).all(fromDate, toDate) as Array<{
    voucher_type: string;
    voucher_number: string;
    is_cancelled: number;
    party_group_nature?: string | null;
    party_group_name?: string | null;
  }>;

  const filteredOutward = allOutward.filter((r) => {
    if (r.voucher_type !== 'Debit Note') return true;
    const grpLower = String(r.party_group_name || '').toLowerCase();
    return r.party_group_nature !== 'Liability' && !grpLower.includes('creditor');
  });

  const specs = [
    { docNum: 1, docTyp: 'Invoices for outward supply', vTypes: ['Sales'] },
    { docNum: 4, docTyp: 'Debit Note', vTypes: ['Debit Note'] },
    { docNum: 5, docTyp: 'Credit Note', vTypes: ['Credit Note', 'Sales Return'] }
  ];

  return specs
    .map((s) => {
      const subset = filteredOutward.filter((r) => s.vTypes.includes(r.voucher_type));
      if (subset.length === 0) return null;
      const canc = subset.filter((r) => r.is_cancelled === 1).length;
      return {
        doc_num: s.docNum,
        doc_typ: s.docTyp,
        from: subset[0].voucher_number,
        to: subset[subset.length - 1].voucher_number,
        totnum: subset.length,
        canc,
        net_issue: Math.max(0, subset.length - canc)
      };
    })
    .filter(Boolean) as Gstr1Summary['doc_issue']['doc_det'];
}

/**
 * Serializes all populated GSTR-1 tables into GST Offline Utility JSON structure.
 */
export function serializeGstr1Json(summary: Gstr1Summary): string {
  const formatted: any = {
    gstin: summary.gstin,
    fp: summary.fp,
    b2b: (summary.b2b || []).map((inv) => ({
      ctin: inv.ctin,
      inv: [{
        inum: inv.inum,
        idt: inv.idt,
        val: toRupees(inv.val_paise),
        pos: inv.pos,
        rchrg: inv.rchrg,
        inv_typ: inv.inv_typ,
        itms: inv.itms.map((it) => ({
          num: it.num,
          itm_det: {
            rt: it.itm_det.rt,
            txval: toRupees(it.itm_det.txval_paise),
            iamt: toRupees(it.itm_det.iamt_paise),
            camt: toRupees(it.itm_det.camt_paise),
            samt: toRupees(it.itm_det.samt_paise),
            csamt: toRupees(it.itm_det.csamt_paise)
          }
        }))
      }]
    })),
    b2cl: (summary.b2cl || []).map((b) => ({
      pos: b.pos,
      inv: [{
        inum: b.inum,
        idt: b.idt,
        val: toRupees(b.val_paise),
        itms: (b.itms || []).map((it: any, idx: number) => ({
          num: idx + 1,
          itm_det: {
            rt: it.rt,
            txval: toRupees(it.txval_paise),
            iamt: toRupees(it.iamt_paise)
          }
        }))
      }]
    })),
    b2cs: (summary.b2cs || []).map((row: any) => ({
      sply_ty: row.iamt_paise > 0 ? 'INTER' : 'INTRA',
      pos: row.pos,
      rt: (row.rate_bp || 0) / 100,
      txval: toRupees(row.txval_paise),
      iamt: toRupees(row.iamt_paise),
      camt: toRupees(row.camt_paise),
      samt: toRupees(row.samt_paise),
      csamt: toRupees(row.csamt_paise)
    })),
    cdnr: (summary.cdnr || []).map((n: any) => ({
      ctin: n.ctin,
      nt: [{
        nt_num: n.nt_num,
        nt_dt: n.nt_dt,
        ntty: n.ntty,
        val: toRupees(n.val_paise),
        pos: n.pos,
        rchrg: n.rchrg || 'N',
        itms: (n.itms || []).map((it: any, idx: number) => ({
          num: idx + 1,
          itm_det: {
            rt: it.rt,
            txval: toRupees(it.txval_paise),
            iamt: toRupees(it.iamt_paise),
            camt: toRupees(it.camt_paise),
            samt: toRupees(it.samt_paise)
          }
        }))
      }]
    })),
    cdnur: (summary.cdnur || []).map((n: any) => ({
      nt_num: n.nt_num,
      nt_dt: n.nt_dt,
      ntty: n.ntty,
      typ: 'B2C',
      val: toRupees(n.val_paise),
      pos: n.pos,
      itms: (n.itms || []).map((it: any, idx: number) => ({
        num: idx + 1,
        itm_det: {
          rt: it.rt,
          txval: toRupees(it.txval_paise),
          iamt: toRupees(it.iamt_paise),
          camt: toRupees(it.camt_paise),
          samt: toRupees(it.samt_paise)
        }
      }))
    })),
    exp: (summary.exp || []).map((e: any) => ({
      exp_typ: e.exp_typ,
      inv: [{
        inum: e.inum,
        idt: e.idt,
        val: toRupees(e.val_paise),
        sbpcode: e.sbpcode || '',
        itms: (e.itms || []).map((it: any) => ({
          rt: it.rt,
          txval: toRupees(it.txval_paise),
          iamt: toRupees(it.iamt_paise)
        }))
      }]
    })),
    nil: {
      inv: [
        {
          sply_ty: 'INTRB2B',
          nil_amt: toRupees(summary.nil?.nil_amt_paise || 0),
          expt_amt: toRupees(summary.nil?.expt_amt_paise || 0),
          ngsup_amt: toRupees(summary.nil?.ngsup_amt_paise || 0)
        }
      ]
    },
    hsn: {
      data: (summary.hsn?.data || []).map((h) => ({
        num: h.num,
        hsn_sc: h.hsn_sc,
        desc: h.desc,
        uqc: h.uqc,
        qty: Number(((h.qty_milli || 0) / 1000).toFixed(3)),
        val: toRupees(h.val_paise),
        txval: toRupees(h.txval_paise),
        iamt: toRupees(h.iamt_paise),
        camt: toRupees(h.camt_paise),
        samt: toRupees(h.samt_paise),
        csamt: toRupees(h.csamt_paise)
      }))
    },
    doc_issue: summary.doc_issue
  };

  return JSON.stringify(formatted, null, 2);
}
