import { buildMultiSheetXlsxWorkbookBytes, type XlsxSheetInput } from './xlsxWriter';
import { saveBinaryFileWithPicker, saveTextFileWithPicker } from './fileSaveHelper';
import { getDbBridge } from '../services/dbBridge';
import type { Gstr1Data } from '../components/gst/Gstr1ExtraTables';
import type { Gstr3bData } from '../components/gst/Gstr3bTableSection';

const toRs = (paise: number) => (paise / 100).toFixed(2);
const parseNum = (v: string | undefined) => Number(String(v || '0').replace(/,/g, '').trim()) || 0;

interface ParsedSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export async function exportGstr1PortalExcel(data: Gstr1Data, companyGstin = '', period = '') {
  const b2bSheet: XlsxSheetInput = {
    sheetName: 'b2b',
    columnTypes: ['text', 'text', 'text', 'date', 'money', 'text', 'money', 'money', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: [
        'GSTIN/UIN of Recipient',
        'Receiver Name',
        'Invoice Number',
        'Invoice date',
        'Invoice Value',
        'Place Of Supply',
        'Taxable Value',
        'CGST',
        'SGST',
        'IGST',
      ],
      rows: data.b2bInvoices.map((inv) => {
        const tot = inv.taxablePaise + inv.cgstPaise + inv.sgstPaise + inv.igstPaise;
        return [
          inv.gstin,
          inv.tradeName,
          inv.invoiceNo,
          inv.date,
          toRs(tot),
          inv.gstin.slice(0, 2) || companyGstin.slice(0, 2),
          toRs(inv.taxablePaise),
          toRs(inv.cgstPaise),
          toRs(inv.sgstPaise),
          toRs(inv.igstPaise),
        ];
      }),
    },
  };

  const b2csSheet: XlsxSheetInput = {
    sheetName: 'b2cs',
    columnTypes: ['text', 'text', 'qty', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Type', 'Place Of Supply', 'Rate', 'Taxable Value', 'Total Tax'],
      rows: data.b2csTotalTaxablePaise > 0
        ? [['OE', companyGstin.slice(0, 2) || '27', '18', toRs(data.b2csTotalTaxablePaise), toRs(data.b2csTotalTaxPaise)]]
        : [],
    },
  };

  const hsnSheet: XlsxSheetInput = {
    sheetName: 'hsn',
    columnTypes: ['text', 'text', 'text', 'qty', 'money', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: ['HSN', 'Description', 'UQC', 'Total Quantity', 'Total Value', 'Taxable Value', 'Total Tax'],
      rows: (data.hsnSummary || []).map((h) => [
        h.hsn,
        h.description || '',
        h.uqc || 'PCS',
        String((h.qtyMilli || 0) / 1000),
        toRs(h.taxablePaise + h.taxPaise),
        toRs(h.taxablePaise),
        toRs(h.taxPaise),
      ]),
    },
  };

  const bytes = buildMultiSheetXlsxWorkbookBytes([b2bSheet, b2csSheet, hsnSheet]);
  return saveBinaryFileWithPicker({
    suggestedFileName: `GSTR1_Portal_${period || 'Return'}.xlsx`,
    bytes,
    category: 'gst_returns',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    title: 'Export GSTR-1 Portal Excel (.xlsx)',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }],
  });
}

export async function exportGstr3bPortalExcel(data: Gstr3bData, _companyGstin = '', period = '') {
  const sheet31: XlsxSheetInput = {
    sheetName: 'Table_3_1_Outward',
    columnTypes: ['text', 'money', 'money', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Nature of Supplies', 'Total Taxable Value', 'Integrated Tax (IGST)', 'Central Tax (CGST)', 'State/UT Tax (SGST)'],
      rows: [
        [
          '(a) Outward taxable supplies (other than zero rated, nil rated and exempted)',
          toRs(data.outwardTaxablePaise),
          toRs(data.outwardIgstPaise),
          toRs(data.outwardCgstPaise),
          toRs(data.outwardSgstPaise),
        ],
      ],
    },
  };
  const sheet4: XlsxSheetInput = {
    sheetName: 'Table_4_ITC',
    columnTypes: ['text', 'money', 'money', 'money'],
    matrix: {
      metaLines: [],
      headers: ['Details', 'Integrated Tax (IGST)', 'Central Tax (CGST)', 'State/UT Tax (SGST)'],
      rows: [
        [
          '(A) ITC Available (All other ITC)',
          toRs(data.itcAvailableIgstPaise),
          toRs(data.itcAvailableCgstPaise),
          toRs(data.itcAvailableSgstPaise),
        ],
      ],
    },
  };
  const bytes = buildMultiSheetXlsxWorkbookBytes([sheet31, sheet4]);
  return saveBinaryFileWithPicker({
    suggestedFileName: `GSTR3B_Portal_${period || 'Return'}.xlsx`,
    bytes,
    category: 'gst_returns',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    title: 'Export GSTR-3B Portal Excel (.xlsx)',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }],
  });
}

export async function convertEditedGstr1ExcelToJson(file: File, companyGstin: string, filingPeriod: string) {
  const bridge = getDbBridge();
  if (!bridge?.parseXlsxFile) throw new Error('Excel reader bridge is unavailable.');
  const wb = await bridge.parseXlsxFile(file.name, new Uint8Array(await file.arrayBuffer()));
  if (!wb?.success || !Array.isArray(wb.sheets)) throw new Error(wb?.error || 'Could not read Excel workbook.');

  const sheets = wb.sheets as ParsedSheet[];
  const findSheet = (name: string) => sheets.find((s) => s.name.trim().toLowerCase() === name);
  const b2bSheet = findSheet('b2b');
  const b2csSheet = findSheet('b2cs');
  const hsnSheet = findSheet('hsn');

  const b2bByGstin = new Map<string, any[]>();
  for (const r of b2bSheet?.rows || []) {
    const ctin = (r[0] || '').trim().toUpperCase();
    const inum = (r[2] || '').trim();
    if (!ctin || !inum) continue;
    const val = parseNum(r[4]);
    const pos = (r[5] || ctin.slice(0, 2)).trim();
    const txval = parseNum(r[6]);
    const camt = parseNum(r[7]);
    const samt = parseNum(r[8]);
    const iamt = parseNum(r[9]);
    const arr = b2bByGstin.get(ctin) || [];
    arr.push({
      inum,
      idt: (r[3] || '').trim(),
      val,
      pos,
      rchrg: 'N',
      inv_typ: 'R',
      itms: [{ num: 1, itm_det: { txval, rt: txval > 0 ? Math.round(((camt + samt + iamt) / txval) * 100) : 18, camt, samt, iamt } }],
    });
    b2bByGstin.set(ctin, arr);
  }

  const portalJson = {
    gstin: companyGstin,
    fp: filingPeriod,
    b2b: Array.from(b2bByGstin.entries()).map(([ctin, inv]) => ({ ctin, inv })),
    b2cs: (b2csSheet?.rows || []).filter((r: string[]) => parseNum(r[3]) > 0).map((r: string[]) => ({
      sply_ty: 'INTRA',
      pos: (r[1] || '').trim(),
      rt: parseNum(r[2]),
      txval: parseNum(r[3]),
      tot_tax: parseNum(r[4]),
    })),
    hsn: {
      data: (hsnSheet?.rows || []).filter((r: string[]) => (r[0] || '').trim()).map((r: string[], idx: number) => ({
        num: idx + 1,
        hsn_sc: (r[0] || '').trim(),
        desc: (r[1] || '').trim(),
        uqc: (r[2] || 'PCS').trim(),
        qty: parseNum(r[3]),
        val: parseNum(r[4]),
        txval: parseNum(r[5]),
        tot_tax: parseNum(r[6]),
      })),
    },
  };

  return saveTextFileWithPicker({
    suggestedFileName: `GSTR1_FromExcel_${filingPeriod || 'Return'}.json`,
    content: JSON.stringify(portalJson, null, 2),
    category: 'gst_returns',
    mimeType: 'application/json',
    title: 'Save Converted GSTR-1 Portal JSON',
    filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
  });
}

export async function convertEditedGstr3bExcelToJson(file: File, companyGstin: string, filingPeriod: string) {
  const bridge = getDbBridge();
  if (!bridge?.parseXlsxFile) throw new Error('Excel reader bridge is unavailable.');
  const wb = await bridge.parseXlsxFile(file.name, new Uint8Array(await file.arrayBuffer()));
  if (!wb?.success || !Array.isArray(wb.sheets)) throw new Error(wb?.error || 'Could not read Excel workbook.');

  const sheets = wb.sheets as ParsedSheet[];
  const outRow = sheets.find((s) => s.name.toLowerCase().includes('3_1'))?.rows?.[0] || [];
  const itcRow = sheets.find((s) => s.name.toLowerCase().includes('itc'))?.rows?.[0] || [];

  const portalJson = {
    gstin: companyGstin,
    ret_period: filingPeriod,
    sup_details: {
      osup_det: {
        txval: parseNum(outRow[1]),
        iamt: parseNum(outRow[2]),
        camt: parseNum(outRow[3]),
        samt: parseNum(outRow[4]),
        csamt: 0,
      },
    },
    itc_elg: {
      itc_avl: [
        {
          ty: 'OTH',
          iamt: parseNum(itcRow[1]),
          camt: parseNum(itcRow[2]),
          samt: parseNum(itcRow[3]),
          csamt: 0,
        },
      ],
    },
  };

  return saveTextFileWithPicker({
    suggestedFileName: `GSTR3B_FromExcel_${filingPeriod || 'Return'}.json`,
    content: JSON.stringify(portalJson, null, 2),
    category: 'gst_returns',
    mimeType: 'application/json',
    title: 'Save Converted GSTR-3B Portal JSON',
    filters: [{ name: 'JSON Files (*.json)', extensions: ['json'] }],
  });
}
