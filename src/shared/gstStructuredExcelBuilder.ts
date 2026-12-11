/**
 * LekhaPro: Phase P17 — Structured Multi-Sheet Excel Export for GSTR-1 & GSTR-3B
 * Organizes every return table and line item onto clean, filter-ready Excel sheets
 * so return filers and CAs can inspect, filter, and reconcile every invoice in Excel.
 */

import { buildMultiSheetXlsxWorkbookBytes, type XlsxSheetInput } from '../utils/xlsxWriter';
import { buildReadableExportFileName } from '../utils/exportFileName';
import { saveBinaryFileWithPicker } from '../utils/fileSaveHelper';
import type { Gstr1Data } from '../components/gst/Gstr1ExtraTables';
import type { Gstr3bData } from '../components/gst/Gstr3bTableSection';

const r2 = (paise?: number) => ((Math.round(paise || 0)) / 100).toFixed(2);

export function buildGstr1StructuredExcelBytes(
  data: Gstr1Data,
  meta: { companyName?: string; gstin?: string; periodLabel?: string }
): Uint8Array {
  const b2b = data.b2bInvoices || [];
  const b2cs = (data as any).b2csSummaries || (data as any).b2cs || [];
  const cdnr = (data as any).cdnrNotes || (data as any).cdnr || [];
  const hsn = (data as any).hsnSummary || (data as any).hsn || [];

  const b2bTaxable = b2b.reduce((s, i) => s + (i.taxablePaise || 0), 0);
  const b2bTax = b2b.reduce((s, i) => s + (i.cgstPaise || 0) + (i.sgstPaise || 0) + (i.igstPaise || 0), 0);

  const sheets: XlsxSheetInput[] = [
    {
      sheetName: 'GSTR1_Summary',
      matrix: {
        metaLines: [],
        headers: ['Table', 'Description', 'Record Count', 'Taxable Value (Rs)', 'Total Tax (Rs)'],
        rows: [
          ['Company', meta.companyName || 'Company', '', meta.gstin || '', meta.periodLabel || ''],
          ['Table 4', 'B2B Registered Invoices', String(b2b.length), r2(b2bTaxable), r2(b2bTax)],
          ['Table 7', 'B2CS Unregistered Summary', String(b2cs.length), '', ''],
          ['Table 9B', 'CDNR Credit / Debit Notes', String(cdnr.length), '', ''],
          ['Table 12', 'HSN-Wise Summary', String(hsn.length), '', '']
        ]
      }
    },
    {
      sheetName: 'Table4_B2B',
      matrix: {
        metaLines: [],
        headers: ['Recipient GSTIN', 'Party Name', 'Invoice No', 'Invoice Date', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Invoice Total'],
        rows: b2b.map((inv: any) => [
          inv.recipientGstin || inv.gstin || '',
          inv.partyName || inv.tradeName || '',
          inv.invoiceNumber || inv.invoiceNo || '',
          inv.invoiceDate || inv.date || '',
          r2(inv.taxablePaise),
          r2(inv.cgstPaise),
          r2(inv.sgstPaise),
          r2(inv.igstPaise),
          r2((inv.taxablePaise || 0) + (inv.cgstPaise || 0) + (inv.sgstPaise || 0) + (inv.igstPaise || 0))
        ])
      }
    },
    {
      sheetName: 'Table7_B2CS',
      matrix: {
        metaLines: [],
        headers: ['Place of Supply', 'GST Rate %', 'Taxable Value', 'CGST', 'SGST', 'IGST'],
        rows: b2cs.map((row: any) => [
          String(row.placeOfSupply || row.pos || ''),
          String(row.gstRatePercent ?? row.rate ?? ''),
          r2(row.taxablePaise),
          r2(row.cgstPaise),
          r2(row.sgstPaise),
          r2(row.igstPaise)
        ])
      }
    },
    {
      sheetName: 'Table12_HSN',
      matrix: {
        metaLines: [],
        headers: ['HSN Code', 'Description', 'UQC', 'Total Qty', 'Taxable Value', 'CGST', 'SGST', 'IGST'],
        rows: hsn.map((row: any) => [
          String(row.hsnCode || row.hsn || ''),
          String(row.description || ''),
          String(row.uqc || row.unit || 'NOS'),
          String(row.totalQty ?? ((row.qtyMilli || 0) / 1000)),
          r2(row.taxablePaise),
          r2(row.cgstPaise),
          r2(row.sgstPaise),
          r2(row.igstPaise)
        ])
      }
    }
  ];

  return buildMultiSheetXlsxWorkbookBytes(sheets);
}

export function buildGstr3bStructuredExcelBytes(
  data: Gstr3bData,
  meta: { companyName?: string; gstin?: string; periodLabel?: string }
): Uint8Array {
  const netCgst = Math.max(0, data.outwardCgstPaise - data.itcAvailableCgstPaise);
  const netSgst = Math.max(0, data.outwardSgstPaise - data.itcAvailableSgstPaise);
  const netIgst = Math.max(0, data.outwardIgstPaise - data.itcAvailableIgstPaise);

  const sheets: XlsxSheetInput[] = [
    {
      sheetName: 'Table3_1_Outward',
      matrix: {
        metaLines: [],
        headers: ['Nature of Supplies', 'Taxable Value', 'IGST', 'CGST', 'SGST'],
        rows: [
          ['Company', meta.companyName || 'Company', meta.gstin || '', meta.periodLabel || '', ''],
          ['(a) Outward taxable supplies', r2(data.outwardTaxablePaise), r2(data.outwardIgstPaise), r2(data.outwardCgstPaise), r2(data.outwardSgstPaise)]
        ]
      }
    },
    {
      sheetName: 'Table4_Eligible_ITC',
      matrix: {
        metaLines: [],
        headers: ['ITC Details', 'IGST', 'CGST', 'SGST', 'Total ITC'],
        rows: [
          [
            '(A) Eligible ITC Available',
            r2(data.itcAvailableIgstPaise),
            r2(data.itcAvailableCgstPaise),
            r2(data.itcAvailableSgstPaise),
            r2(data.itcAvailableIgstPaise + data.itcAvailableCgstPaise + data.itcAvailableSgstPaise)
          ]
        ]
      }
    },
    {
      sheetName: 'Table6_Tax_Payable',
      matrix: {
        metaLines: [],
        headers: ['Tax Head', 'Output Liability', 'Eligible ITC', 'Net Cash Payable'],
        rows: [
          ['IGST', r2(data.outwardIgstPaise), r2(data.itcAvailableIgstPaise), r2(netIgst)],
          ['CGST', r2(data.outwardCgstPaise), r2(data.itcAvailableCgstPaise), r2(netCgst)],
          ['SGST', r2(data.outwardSgstPaise), r2(data.itcAvailableSgstPaise), r2(netSgst)],
          [
            'TOTAL',
            r2(data.outwardIgstPaise + data.outwardCgstPaise + data.outwardSgstPaise),
            r2(data.itcAvailableIgstPaise + data.itcAvailableCgstPaise + data.itcAvailableSgstPaise),
            r2(netIgst + netCgst + netSgst)
          ]
        ]
      }
    }
  ];

  return buildMultiSheetXlsxWorkbookBytes(sheets);
}

export async function exportGstr1StructuredExcel(
  data: Gstr1Data,
  meta: { companyName?: string; gstin?: string; periodLabel?: string }
): Promise<void> {
  const bytes = buildGstr1StructuredExcelBytes(data, meta);
  const fileName = buildReadableExportFileName({
    reportName: 'GSTR1_Structured',
    periodLabel: meta.periodLabel,
    extension: 'xlsx'
  });
  await saveBinaryFileWithPicker({
    suggestedFileName: fileName,
    bytes,
    category: 'gst_returns',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
  });
}

export async function exportGstr3bStructuredExcel(
  data: Gstr3bData,
  meta: { companyName?: string; gstin?: string; periodLabel?: string }
): Promise<void> {
  const bytes = buildGstr3bStructuredExcelBytes(data, meta);
  const fileName = buildReadableExportFileName({
    reportName: 'GSTR3B_Structured',
    periodLabel: meta.periodLabel,
    extension: 'xlsx'
  });
  await saveBinaryFileWithPicker({
    suggestedFileName: fileName,
    bytes,
    category: 'gst_returns',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
  });
}
