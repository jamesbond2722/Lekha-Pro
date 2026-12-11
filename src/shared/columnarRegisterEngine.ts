/**
 * LekhaPro: Phase P17 — Audit Columnar Register Engine (F8)
 * Dynamically pivots every ledger/tax head used in the selected vouchers into
 * its own column, with optional Party GSTIN, PAN, State, Ref No, and Narration.
 * Produces flat, Pivot-Table-ready rows (zero merged cells) for Excel auditing.
 * All money values are integer paise.
 */

import { buildMultiSheetXlsxWorkbookBytes } from '../utils/xlsxWriter';
import { buildReadableExportFileName } from '../utils/exportFileName';
import { saveBinaryFileWithPicker } from '../utils/fileSaveHelper';

export interface ColumnarOptions {
  voucherTypeFilter?: string; // 'ALL' | 'Sales' | 'Purchase' | etc.
  includeGstin?: boolean;
  includePan?: boolean;
  includeState?: boolean;
  includeRefNo?: boolean;
  includeNarration?: boolean;
}

export interface ColumnarVoucherLike {
  id: string;
  date: string;
  voucherType: string;
  voucherNumber: string;
  partyName?: string;
  partyLedgerId?: string;
  referenceNo?: string;
  narration?: string;
  isCancelled?: boolean;
  totalAmountPaise: number;
  entries: Array<{
    ledgerId: string;
    ledgerName?: string;
    type: 'Dr' | 'Cr';
    amountPaise: number;
  }>;
}

export interface ColumnarLedgerMeta {
  id: string;
  name: string;
  gstin?: string | null;
  pan?: string | null;
  state?: string | null;
}

export interface ColumnarRow {
  id: string;
  date: string;
  voucherType: string;
  voucherNumber: string;
  partyName: string;
  gstin: string;
  pan: string;
  state: string;
  referenceNo: string;
  narration: string;
  grossTotalPaise: number;
  ledgerAmountsPaise: Record<string, number>;
}

export interface ColumnarResult {
  ledgerColumns: string[];
  rows: ColumnarRow[];
  grossTotalPaise: number;
  columnTotalsPaise: Record<string, number>;
}

function ledgerSortWeight(name: string): number {
  const n = name.toLowerCase();
  if (/sales|purchase/.test(n)) return 1;
  if (/cgst|sgst|igst|utgst|cess|gst/.test(n)) return 2;
  if (/round|freight|packing|discount|charge/.test(n)) return 3;
  return 4;
}

export function buildColumnarRegister(
  vouchers: ColumnarVoucherLike[],
  ledgers: ColumnarLedgerMeta[],
  opts: ColumnarOptions = {}
): ColumnarResult {
  const ledgerById = new Map(ledgers.map((l) => [l.id, l]));
  const ledgerByName = new Map(ledgers.map((l) => [l.name.toLowerCase(), l]));
  const typeFilter = (opts.voucherTypeFilter || 'ALL').trim();

  const filtered = vouchers.filter((v) => {
    if (v.isCancelled) return false;
    if (typeFilter !== 'ALL' && v.voucherType !== typeFilter) return false;
    return true;
  });

  const discoveredLedgers = new Set<string>();
  const rows: ColumnarRow[] = [];
  let grossTotalPaise = 0;
  const columnTotalsPaise: Record<string, number> = {};

  for (const v of filtered) {
    const partyMeta =
      (v.partyLedgerId ? ledgerById.get(v.partyLedgerId) : undefined) ||
      (v.partyName ? ledgerByName.get(v.partyName.toLowerCase()) : undefined);
    const partyLabel = partyMeta?.name || v.partyName || v.entries[0]?.ledgerName || '—';
    const ledgerAmountsPaise: Record<string, number> = {};

    for (const e of v.entries || []) {
      const lName = e.ledgerName || ledgerById.get(e.ledgerId)?.name || e.ledgerId;
      // Skip the party control line itself so the pivoted columns show Sales/Purchase/Tax/Expense breakup
      if (partyMeta && e.ledgerId === partyMeta.id) continue;
      if (!partyMeta && lName.toLowerCase() === partyLabel.toLowerCase()) continue;

      discoveredLedgers.add(lName);
      const amt = Math.round(e.amountPaise || 0);
      ledgerAmountsPaise[lName] = (ledgerAmountsPaise[lName] || 0) + amt;
      columnTotalsPaise[lName] = (columnTotalsPaise[lName] || 0) + amt;
    }

    const gross = Math.round(v.totalAmountPaise || 0);
    grossTotalPaise += gross;

    rows.push({
      id: v.id,
      date: v.date,
      voucherType: v.voucherType,
      voucherNumber: v.voucherNumber,
      partyName: partyLabel,
      gstin: partyMeta?.gstin || '',
      pan: partyMeta?.pan || '',
      state: partyMeta?.state || '',
      referenceNo: v.referenceNo || '',
      narration: v.narration || '',
      grossTotalPaise: gross,
      ledgerAmountsPaise
    });
  }

  const ledgerColumns = [...discoveredLedgers].sort((a, b) => {
    const wa = ledgerSortWeight(a);
    const wb = ledgerSortWeight(b);
    return wa !== wb ? wa - wb : a.localeCompare(b, undefined, { sensitivity: 'base' });
  });

  return { ledgerColumns, rows, grossTotalPaise, columnTotalsPaise };
}

export function buildColumnarExcelBytes(
  result: ColumnarResult,
  opts: ColumnarOptions & { reportTitle?: string } = {}
): Uint8Array {
  const headers: string[] = ['Date', 'Voucher Type', 'Voucher No', 'Party / Particulars'];
  if (opts.includeGstin) headers.push('Party GSTIN');
  if (opts.includePan) headers.push('Party PAN');
  if (opts.includeState) headers.push('Place of Supply');
  if (opts.includeRefNo) headers.push('Reference No');
  headers.push('Gross Total');
  for (const col of result.ledgerColumns) headers.push(col);
  if (opts.includeNarration) headers.push('Narration');

  const toRupees = (p: number) => (p ? (p / 100).toFixed(2) : '0.00');

  const matrixRows: string[][] = result.rows.map((r) => {
    const row: string[] = [r.date, r.voucherType, r.voucherNumber, r.partyName];
    if (opts.includeGstin) row.push(r.gstin);
    if (opts.includePan) row.push(r.pan);
    if (opts.includeState) row.push(r.state);
    if (opts.includeRefNo) row.push(r.referenceNo);
    row.push(toRupees(r.grossTotalPaise));
    for (const col of result.ledgerColumns) {
      row.push(toRupees(r.ledgerAmountsPaise[col] || 0));
    }
    if (opts.includeNarration) row.push(r.narration);
    return row;
  });

  const totalRow: string[] = ['TOTAL', '', '', `${result.rows.length} Vouchers`];
  if (opts.includeGstin) totalRow.push('');
  if (opts.includePan) totalRow.push('');
  if (opts.includeState) totalRow.push('');
  if (opts.includeRefNo) totalRow.push('');
  totalRow.push(toRupees(result.grossTotalPaise));
  for (const col of result.ledgerColumns) {
    totalRow.push(toRupees(result.columnTotalsPaise[col] || 0));
  }
  if (opts.includeNarration) totalRow.push('');
  matrixRows.push(totalRow);

  return buildMultiSheetXlsxWorkbookBytes([
    {
      sheetName: (opts.reportTitle || 'Columnar_Register').slice(0, 31),
      matrix: { metaLines: [], headers, rows: matrixRows }
    }
  ]);
}

export async function exportColumnarRegisterExcel(
  result: ColumnarResult,
  opts: ColumnarOptions & { reportTitle?: string; fromDate?: string; toDate?: string } = {}
): Promise<void> {
  const bytes = buildColumnarExcelBytes(result, opts);
  const fileName = buildReadableExportFileName({
    reportName: opts.reportTitle || 'Columnar_Register',
    fromDate: opts.fromDate,
    toDate: opts.toDate,
    extension: 'xlsx'
  });
  await saveBinaryFileWithPicker({
    suggestedFileName: fileName,
    bytes,
    category: 'reports',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filters: [{ name: 'Excel Workbook (*.xlsx)', extensions: ['xlsx'] }]
  });
}
