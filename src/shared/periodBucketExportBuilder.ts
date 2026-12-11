/**
 * LekhaPro: Phase 8C — Period Buckets Excel Export Builders
 * Builds structured Excel (.xlsx) matrices for:
 *  - Ledger period buckets (Ledger Monthly Summary + CGST / SGST / IGST ledgers)
 *  - Stock item period buckets (qty in thousandths -> formatted, value in integer paise)
 *  - Sales / Purchase Register voucher-type period buckets
 * Guarantees Excel Grand Total rows equal on-screen totals to the exact paisa.
 * Rule: Strictly <= 300 lines.
 */

import type {
  LedgerPeriodBucketsResult,
  StockPeriodBucketsResult,
  VoucherTotalPeriodBucketsResult
} from '../../electron/engine/reports/periodBucketsEngine';
import type { ExportCellType } from './exportColumnTypes';
import type { XlsxRowKind } from '../utils/xlsxWriter';
import { buildCompressedXlsxWorkbookBytesAsync } from '../utils/xlsxWriter';
import { formatQty } from '../utils/formatters';

export interface PeriodBucketExportSpec {
  sheetName: string;
  fileName: string;
  headers: string[];
  columnTypes: ExportCellType[];
  rows: Array<Array<string | number>>;
  rowKinds: XlsxRowKind[];
}

const paiseStr = (paise: number): string => (Math.round(paise || 0) / 100).toFixed(2);
const drCrStr = (signedPaise: number): string => {
  const n = Math.round(signedPaise || 0);
  return `${(Math.abs(n) / 100).toFixed(2)} ${n >= 0 ? 'Dr' : 'Cr'}`;
};
const safeName = (s: string): string => (s || 'Report').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40);

export function buildLedgerBucketsExcelSpec(res: LedgerPeriodBucketsResult): PeriodBucketExportSpec {
  const headers = ['Period', 'From', 'To', 'Opening', 'Debit (₹)', 'Credit (₹)', 'Closing'];
  const columnTypes: ExportCellType[] = ['text', 'date', 'date', 'balanceDrCr', 'money', 'money', 'balanceDrCr'];
  const rows: Array<Array<string | number>> = res.buckets.map((b) => [
    b.bucketLabel,
    b.fromDate,
    b.toDate,
    drCrStr(b.openingPaise),
    paiseStr(b.debitPaise),
    paiseStr(b.creditPaise),
    drCrStr(b.closingPaise)
  ]);
  rows.push([
    'GRAND TOTAL',
    res.fromDate,
    res.toDate,
    drCrStr(res.openingPaise),
    paiseStr(res.totalDebitPaise),
    paiseStr(res.totalCreditPaise),
    drCrStr(res.closingPaise)
  ]);
  const rowKinds: XlsxRowKind[] = [...res.buckets.map((): XlsxRowKind => 'normal'), 'total'];
  return {
    sheetName: `${res.ledgerName || 'Ledger'} Summary`.slice(0, 31),
    fileName: `LedgerPeriod_${safeName(res.ledgerName)}_${res.granularity}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds
  };
}

export function buildStockBucketsExcelSpec(res: StockPeriodBucketsResult): PeriodBucketExportSpec {
  const headers = [
    'Period',
    'Opening Qty',
    'Opening Value (₹)',
    'Inward Qty',
    'Inward Value (₹)',
    'Outward Qty',
    'Outward Value (₹)',
    'Closing Qty',
    'Closing Value (₹)'
  ];
  const columnTypes: ExportCellType[] = ['text', 'qty', 'money', 'qty', 'money', 'qty', 'money', 'qty', 'money'];
  const rows: Array<Array<string | number>> = res.buckets.map((b) => [
    b.bucketLabel,
    formatQty(b.openingQtyMilli),
    paiseStr(b.openingValuePaise),
    formatQty(b.inwardQtyMilli),
    paiseStr(b.inwardValuePaise),
    formatQty(b.outwardQtyMilli),
    paiseStr(b.outwardValuePaise),
    formatQty(b.closingQtyMilli),
    paiseStr(b.closingValuePaise)
  ]);
  rows.push([
    'GRAND TOTAL',
    formatQty(res.openingQtyMilli),
    paiseStr(res.openingValuePaise),
    formatQty(res.totalInwardQtyMilli),
    paiseStr(res.totalInwardValuePaise),
    formatQty(res.totalOutwardQtyMilli),
    paiseStr(res.totalOutwardValuePaise),
    formatQty(res.closingQtyMilli),
    paiseStr(res.closingValuePaise)
  ]);
  const rowKinds: XlsxRowKind[] = [...res.buckets.map((): XlsxRowKind => 'normal'), 'total'];
  return {
    sheetName: `${res.itemName || 'Stock'} Period`.slice(0, 31),
    fileName: `StockPeriod_${safeName(res.itemName)}_${res.granularity}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds
  };
}

export function buildRegisterBucketsExcelSpec(res: VoucherTotalPeriodBucketsResult): PeriodBucketExportSpec {
  const headers = ['Period', 'From', 'To', 'Voucher Count', 'Amount (₹)', 'Cumulative (₹)'];
  const columnTypes: ExportCellType[] = ['text', 'date', 'date', 'qty', 'money', 'money'];
  const rows: Array<Array<string | number>> = res.buckets.map((b) => [
    b.bucketLabel,
    b.fromDate,
    b.toDate,
    b.voucherCount,
    paiseStr(b.totalAmountPaise),
    paiseStr(b.cumulativePaise)
  ]);
  rows.push([
    'GRAND TOTAL',
    res.fromDate,
    res.toDate,
    res.totalVoucherCount,
    paiseStr(res.totalAmountPaise),
    paiseStr(res.totalAmountPaise)
  ]);
  const rowKinds: XlsxRowKind[] = [...res.buckets.map((): XlsxRowKind => 'normal'), 'total'];
  return {
    sheetName: `${res.voucherType} Register`.slice(0, 31),
    fileName: `${safeName(res.voucherType)}_Register_${res.granularity}.xlsx`,
    headers,
    columnTypes,
    rows,
    rowKinds
  };
}

export async function downloadPeriodBucketXlsx(spec: PeriodBucketExportSpec, companyName?: string): Promise<void> {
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
