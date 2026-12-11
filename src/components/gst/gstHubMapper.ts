import type { Gstr1Summary } from '../../../electron/engine/gst/types';
import type { Gstr1Data } from './Gstr1ExtraTables';
import { saveTextFileWithPicker } from '../../utils/fileSaveHelper';

export function monthBounds(ym: string): { fromDate: string; toDate: string; filingPeriod: string } {
  const [yrStr, moStr] = (ym || '2026-04').split('-');
  const yr = parseInt(yrStr, 10) || 2026;
  const mo = parseInt(moStr, 10) || 4;
  const lastDay = new Date(yr, mo, 0).getDate();
  const mm = String(mo).padStart(2, '0');
  return {
    fromDate: `${yr}-${mm}-01`,
    toDate: `${yr}-${mm}-${String(lastDay).padStart(2, '0')}`,
    filingPeriod: `${mm}${yr}`
  };
}

export function downloadJsonFile(filename: string, content: string): void {
  void saveTextFileWithPicker({
    suggestedFileName: filename,
    content,
    mimeType: 'application/json',
    title: 'Save GST JSON File',
    filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }]
  });
}

export const EMPTY_GSTR1_DATA: Gstr1Data = {
  b2bInvoices: [],
  b2clInvoices: [],
  exportInvoices: [],
  cdnrNotes: [],
  cdnurNotes: [],
  nilSummary: { nilPaise: 0, exemptPaise: 0, nonGstPaise: 0 },
  b2csTotalTaxablePaise: 0,
  b2csTotalTaxPaise: 0,
  hsnSummary: [],
  docSummary: []
};

function sumNoteItems(items: any[]) {
  let taxablePaise = 0;
  let taxPaise = 0;
  for (const it of items || []) {
    taxablePaise += it.txval_paise || 0;
    taxPaise += (it.camt_paise || 0) + (it.samt_paise || 0) + (it.iamt_paise || 0);
  }
  return { taxablePaise, taxPaise };
}

export function mapGstr1SummaryToUi(s1: Gstr1Summary): Gstr1Data {
  return {
    b2bInvoices: (s1.b2b || []).map((inv) => ({
      gstin: inv.ctin,
      tradeName: inv.cname || 'Registered Customer',
      invoiceNo: inv.inum,
      date: inv.idt,
      invType: inv.inv_typ,
      taxablePaise: (inv.itms || []).reduce((acc, it) => acc + (it.itm_det?.txval_paise || 0), 0),
      cgstPaise: (inv.itms || []).reduce((acc, it) => acc + (it.itm_det?.camt_paise || 0), 0),
      sgstPaise: (inv.itms || []).reduce((acc, it) => acc + (it.itm_det?.samt_paise || 0), 0),
      igstPaise: (inv.itms || []).reduce((acc, it) => acc + (it.itm_det?.iamt_paise || 0), 0),
      totalPaise: inv.val_paise || 0
    })),
    b2clInvoices: (s1.b2cl || []).map((inv: any) => ({
      pos: inv.pos || '',
      partyName: inv.party_name || 'Unregistered Buyer',
      invoiceNo: inv.inum,
      date: inv.idt,
      taxablePaise: (inv.itms || []).reduce((acc: number, it: any) => acc + (it.txval_paise || 0), 0),
      igstPaise: (inv.itms || []).reduce((acc: number, it: any) => acc + (it.iamt_paise || 0), 0),
      totalPaise: inv.val_paise || 0
    })),
    exportInvoices: (s1.exp || []).map((ex: any) => ({
      expType: ex.exp_typ || 'EXPWP',
      partyName: ex.party_name || 'Overseas Buyer',
      invoiceNo: ex.inum,
      date: ex.idt,
      taxablePaise: (ex.itms || []).reduce((acc: number, it: any) => acc + (it.txval_paise || 0), 0),
      igstPaise: (ex.itms || []).reduce((acc: number, it: any) => acc + (it.iamt_paise || 0), 0),
      totalPaise: ex.val_paise || 0
    })),
    cdnrNotes: (s1.cdnr || []).map((n: any) => {
      const totals = sumNoteItems(n.itms);
      return {
        gstin: n.ctin,
        partyName: n.party_name || 'Registered Party',
        noteNo: n.nt_num,
        date: n.nt_dt,
        noteType: n.ntty === 'D' ? 'D' : 'C',
        taxablePaise: totals.taxablePaise,
        taxPaise: totals.taxPaise,
        totalPaise: n.val_paise || 0
      };
    }),
    cdnurNotes: (s1.cdnur || []).map((n: any) => {
      const totals = sumNoteItems(n.itms);
      return {
        partyName: n.party_name || 'Unregistered Party',
        noteNo: n.nt_num,
        date: n.nt_dt,
        noteType: n.ntty === 'D' ? 'D' : 'C',
        taxablePaise: totals.taxablePaise,
        taxPaise: totals.taxPaise,
        totalPaise: n.val_paise || 0
      };
    }),
    nilSummary: {
      nilPaise: s1.nil?.nil_amt_paise || 0,
      exemptPaise: s1.nil?.expt_amt_paise || 0,
      nonGstPaise: s1.nil?.ngsup_amt_paise || 0
    },
    b2csTotalTaxablePaise: (s1.b2cs || []).reduce((acc: number, row: any) => acc + (row.txval_paise || 0), 0),
    b2csTotalTaxPaise: (s1.b2cs || []).reduce(
      (acc: number, row: any) => acc + (row.camt_paise || 0) + (row.samt_paise || 0) + (row.iamt_paise || 0),
      0
    ),
    hsnSummary: (s1.hsn?.data || []).map((h) => ({
      hsn: h.hsn_sc,
      description: h.desc || 'Goods / Services',
      uqc: h.uqc || 'NOS',
      qtyMilli: h.qty_milli || 0,
      taxablePaise: h.txval_paise || 0,
      taxPaise: (h.camt_paise || 0) + (h.samt_paise || 0) + (h.iamt_paise || 0)
    })),
    docSummary: (s1.doc_issue?.doc_det || []).map((d) => ({
      docNum: d.doc_num,
      docType: d.doc_typ,
      from: d.from,
      to: d.to,
      totalCount: d.totnum,
      cancelledCount: d.canc,
      netIssuedCount: d.net_issue
    }))
  };
}
