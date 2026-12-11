/**
 * LekhaPro: Phase 9B — Stock Movement & Transfer Analysis Excel (.xlsx) Export Builder
 * Rule: Strictly <= 300 lines. Grand Totals match screen totals to the exact paisa.
 */

import type {
  StockMovementAnalysisResult,
  StockTransferAnalysisResult
} from '../../electron/engine/reports/stockMovementAnalysisEngine';
import type { ExportCellType } from './exportColumnTypes';
import type { XlsxRowKind } from '../utils/xlsxWriter';
import { buildCompressedXlsxWorkbookBytesAsync } from '../utils/xlsxWriter';
import { formatQty } from '../utils/formatters';

const paiseStr = (p: number): string => (Math.round(p || 0) / 100).toFixed(2);

export interface MovementExcelSpec {
  sheetName: string;
  fileName: string;
  headers: string[];
  columnTypes: ExportCellType[];
  rows: Array<Array<string | number>>;
  rowKinds: XlsxRowKind[];
}

export function buildStockMovementExcelSpec(res: StockMovementAnalysisResult): MovementExcelSpec {
  const headers = [
    'Particulars', 'Unit',
    'Opening Qty', 'Opening Value (₹)',
    'Inward Qty', 'Inward Free Qty', 'Inward Value (₹)',
    'Outward Qty', 'Outward Free Qty', 'Outward Value (₹)',
    'Closing Qty', 'Closing Value (₹)', 'Status'
  ];
  const columnTypes: ExportCellType[] = [
    'text', 'text',
    'qty', 'money',
    'qty', 'qty', 'money',
    'qty', 'qty', 'money',
    'qty', 'money', 'text'
  ];

  const rows: Array<Array<string | number>> = res.rows.map((r) => [
    r.name, r.unitSymbol,
    formatQty(r.openingQtyMilli), paiseStr(r.openingValuePaise),
    formatQty(r.inwardQtyMilli), formatQty(r.inwardFreeQtyMilli), paiseStr(r.inwardValuePaise),
    formatQty(r.outwardQtyMilli), formatQty(r.outwardFreeQtyMilli), paiseStr(r.outwardValuePaise),
    formatQty(r.closingQtyMilli), paiseStr(r.closingValuePaise),
    r.isNegativeStock ? 'NEGATIVE STOCK' : 'OK'
  ]);

  rows.push([
    'GRAND TOTAL', '',
    formatQty(res.totals.openingQtyMilli), paiseStr(res.totals.openingValuePaise),
    formatQty(res.totals.inwardQtyMilli), '', paiseStr(res.totals.inwardValuePaise),
    formatQty(res.totals.outwardQtyMilli), '', paiseStr(res.totals.outwardValuePaise),
    formatQty(res.totals.closingQtyMilli), paiseStr(res.totals.closingValuePaise),
    res.negativeStockCount > 0 ? `${res.negativeStockCount} Negative` : 'OK'
  ]);

  return {
    sheetName: `Movement (${res.groupBy})`.slice(0, 31),
    fileName: `StockMovement_${res.groupBy}_${res.fromDate}_to_${res.toDate}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds: [...res.rows.map((): XlsxRowKind => 'normal'), 'total']
  };
}

export function buildTransferAnalysisExcelSpec(res: StockTransferAnalysisResult): MovementExcelSpec {
  const headers = ['Date', 'Vch Type', 'Vch No', 'Stock Item', 'Unit', 'From', 'To', 'Qty', 'Value (₹)'];
  const columnTypes: ExportCellType[] = ['date', 'text', 'id', 'text', 'text', 'text', 'text', 'qty', 'money'];
  const rows: Array<Array<string | number>> = res.rows.map((r) => [
    r.date, r.voucherType, r.voucherNumber, r.itemName, r.unitSymbol, r.fromGodown, r.toGodown, formatQty(r.qtyMilli), paiseStr(r.valuePaise)
  ]);
  rows.push(['GRAND TOTAL', '', `${res.totals.transferCount} lines`, '', '', '', '', formatQty(res.totals.totalQtyMilli), paiseStr(res.totals.totalValuePaise)]);
  return {
    sheetName: 'Transfer Analysis',
    fileName: `StockTransfers_${res.fromDate}_to_${res.toDate}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds: [...res.rows.map((): XlsxRowKind => 'normal'), 'total']
  };
}

export async function downloadMovementAnalysisXlsx(spec: MovementExcelSpec, companyName?: string): Promise<void> {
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
