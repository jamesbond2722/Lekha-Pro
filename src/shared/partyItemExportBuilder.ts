/**
 * LekhaPro: Phase 9A — Party-Item Analysis Excel (.xlsx) Export Builder
 * Guarantees Grand Totals in Excel match on-screen totals to the exact paisa.
 * Rule: Strictly <= 300 lines.
 */

import type { PartyItemAnalysisResult } from '../../electron/engine/reports/partyItemAnalysisEngine';
import type { ExportCellType } from './exportColumnTypes';
import type { XlsxRowKind } from '../utils/xlsxWriter';
import { buildCompressedXlsxWorkbookBytesAsync } from '../utils/xlsxWriter';
import { formatQty } from '../utils/formatters';

const paiseStr = (p: number): string => (Math.round(p || 0) / 100).toFixed(2);
const bpStr = (bp: number): string => `${(Math.round(bp || 0) / 100).toFixed(2)}%`;

export interface PartyItemExcelSpec {
  sheetName: string;
  fileName: string;
  headers: string[];
  columnTypes: ExportCellType[];
  rows: Array<Array<string | number>>;
  rowKinds: XlsxRowKind[];
}

export function buildPartyItemAnalysisExcelSpec(res: PartyItemAnalysisResult): PartyItemExcelSpec {
  const headers = [
    'Stock Item',
    'HSN',
    'Unit',
    'Purchase Qty',
    'Pur. Free Qty',
    'Pur. Eff. Rate (₹)',
    'Purchase Value (₹)',
    'Sales Qty',
    'Sales Free Qty',
    'Sales Eff. Rate (₹)',
    'Sales Value (₹)',
    'Returns Qty',
    'Returns Value (₹)',
    'Last Pur. Rate (₹)',
    'Current Sales Rate (₹)',
    'Margin (₹)',
    'Margin %'
  ];
  const columnTypes: ExportCellType[] = [
    'text', 'text', 'text',
    'qty', 'qty', 'money', 'money',
    'qty', 'qty', 'money', 'money',
    'qty', 'money', 'money', 'money', 'money', 'text'
  ];

  const rows: Array<Array<string | number>> = res.rows.map((r) => [
    r.itemName,
    r.hsnCode,
    r.unitSymbol,
    formatQty(r.purchaseQtyMilli),
    formatQty(r.purchaseFreeQtyMilli),
    paiseStr(r.purchaseEffectiveRatePaise),
    paiseStr(r.purchaseValuePaise),
    formatQty(r.salesQtyMilli),
    formatQty(r.salesFreeQtyMilli),
    paiseStr(r.salesEffectiveRatePaise),
    paiseStr(r.salesValuePaise),
    formatQty(r.returnQtyMilli),
    paiseStr(r.returnValuePaise),
    paiseStr(r.lastPurchaseRatePaise),
    paiseStr(r.currentSalesRatePaise),
    paiseStr(r.marginValuePaise),
    bpStr(r.marginPercentBp)
  ]);

  rows.push([
    'GRAND TOTAL',
    '',
    '',
    formatQty(res.totals.purchaseQtyMilli),
    '',
    '',
    paiseStr(res.totals.purchaseValuePaise),
    formatQty(res.totals.salesQtyMilli),
    '',
    '',
    paiseStr(res.totals.salesValuePaise),
    formatQty(res.totals.returnQtyMilli),
    paiseStr(res.totals.returnValuePaise),
    '',
    '',
    paiseStr(res.totals.marginValuePaise),
    bpStr(res.totals.marginPercentBp)
  ]);

  const rowKinds: XlsxRowKind[] = [...res.rows.map((): XlsxRowKind => 'normal'), 'total'];
  const safeTarget = (res.targetName || 'All').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 30);

  return {
    sheetName: 'Party-Item Analysis',
    fileName: `PartyItemAnalysis_${safeTarget}_${res.fromDate}_to_${res.toDate}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds
  };
}

export async function downloadPartyItemAnalysisXlsx(res: PartyItemAnalysisResult, companyName?: string): Promise<void> {
  const spec = buildPartyItemAnalysisExcelSpec(res);
  const bytes = await buildCompressedXlsxWorkbookBytesAsync(
    { metaLines: [], headers: spec.headers, rows: spec.rows },
    spec.sheetName,
    spec.columnTypes,
    spec.rowKinds
  );
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = spec.fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
