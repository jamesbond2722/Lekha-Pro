/**
 * src/shared/registerExportBuilders.ts
 * ---------------------------------------------------------------------------
 * Industry-Grade Register Export Builders (Day Book, Journal Register, Ledger):
 *   - In Detailed Mode (`cfg.isDetailed === true`), expands every voucher into
 *     stacked Debit (`Dr`) & Credit (`Cr`) ledger sub-rows with dedicated
 *     numeric `Debit (₹)` and `Credit (₹)` columns (Tally / CA audit standard)
 *     plus wrapped Narration sub-row — never cramming entries into one string.
 *   - Preserves active filters (`appliedFiltersLabel`) and computes totals
 *     strictly on the filtered / marked rows.
 *   - Returns `rowKinds` so `xlsxWriter.ts` applies colourful voucher headers,
 *     indented Dr/Cr child rows, italic narration rows, and double-ruled totals.
 * Strictly < 300 lines.
 * ---------------------------------------------------------------------------
 */
import type { Voucher } from '../types';
import type { FullLedgerRow, LedgerMonthlyRow } from '../../electron/engine/reports/ledgerStatementEngine';
import type { DayBookF12Config, LedgerStatementF12Config } from './reportF12Config';
import type { ExportCellType } from './exportColumnTypes';
import type { XlsxRowKind } from '../utils/xlsxWriter';
import { compareVouchersChronological } from './voucherOrderingAndTotals';

export interface RegisterExportPayload {
  headers: string[];
  columnTypes: ExportCellType[];
  rows: Array<Array<string | number>>;
  rowKinds: XlsxRowKind[];
  transactionRowCount: number;
  appliedFilterSummary?: string;
}

const fmtDrCr = (signedPaise: number): string =>
  signedPaise === 0
    ? '0.00'
    : `${(Math.abs(signedPaise) / 100).toFixed(2)} ${signedPaise >= 0 ? 'Dr' : 'Cr'}`;

const fmtMoneyOrBlank = (paise: number): string =>
  !paise || paise === 0 ? '' : (paise / 100).toFixed(2);

export function buildLedgerStatementExportData(params: {
  cfg: LedgerStatementF12Config;
  rows: FullLedgerRow[];
  monthly: LedgerMonthlyRow[];
  openingPaise: number;
  closingPaise: number;
  totalDrPaise: number;
  totalCrPaise: number;
  appliedFilterSummary?: string;
}): RegisterExportPayload {
  const { cfg, rows, monthly, openingPaise, closingPaise, totalDrPaise, totalCrPaise, appliedFilterSummary } = params;
  if (cfg.viewMode === 'monthly') {
    const mRows = [
      ...monthly.map((m) => [
        m.monthLabel,
        fmtMoneyOrBlank(m.debitPaise),
        fmtMoneyOrBlank(m.creditPaise),
        fmtDrCr(m.closingPaise),
      ]),
      ['GRAND TOTAL', (totalDrPaise / 100).toFixed(2), (totalCrPaise / 100).toFixed(2), fmtDrCr(closingPaise)],
    ];
    return {
      headers: ['Month', 'Debit (₹)', 'Credit (₹)', 'Closing Balance'],
      columnTypes: ['text', 'money', 'money', 'balanceDrCr'],
      rows: mRows,
      rowKinds: [...monthly.map((): XlsxRowKind => 'normal'), 'total'],
      transactionRowCount: monthly.length,
      appliedFilterSummary,
    };
  }

  const headers: string[] = ['Date', 'Particulars', 'Vch Type'];
  const columnTypes: ExportCellType[] = ['date', 'text', 'text'];
  if (cfg.showVoucherNo) {
    headers.push('Vch No');
    columnTypes.push('id');
  }
  headers.push('Debit (₹)', 'Credit (₹)');
  columnTypes.push('money', 'money');
  if (cfg.showRunningBalance) {
    headers.push('Running Balance');
    columnTypes.push('balanceDrCr');
  }
  if (cfg.showNarration) {
    headers.push('Narration');
    columnTypes.push('text');
  }

  const outRows: Array<Array<string | number>> = [];
  const rowKinds: XlsxRowKind[] = [];

  const padRow = (
    date: string,
    particulars: string,
    vchType: string,
    vchNo: string,
    dr: string,
    cr: string,
    bal: string,
    narr: string,
  ): Array<string | number> => {
    const r: Array<string | number> = [date, particulars, vchType];
    if (cfg.showVoucherNo) r.push(vchNo);
    r.push(dr, cr);
    if (cfg.showRunningBalance) r.push(bal);
    if (cfg.showNarration) r.push(narr);
    return r;
  };

  outRows.push(
    padRow(
      '',
      'Opening Balance',
      '',
      '',
      openingPaise > 0 ? (openingPaise / 100).toFixed(2) : '',
      openingPaise < 0 ? (Math.abs(openingPaise) / 100).toFixed(2) : '',
      fmtDrCr(openingPaise),
      '',
    ),
  );
  rowKinds.push('section');

  for (const r of rows) {
    outRows.push(
      padRow(
        r.date,
        r.particulars,
        r.voucherType,
        String(r.voucherNumber || ''),
        fmtMoneyOrBlank(r.debitPaise),
        fmtMoneyOrBlank(r.creditPaise),
        fmtDrCr(r.runningBalancePaise),
        cfg.isDetailed ? '' : r.narration || '',
      ),
    );
    rowKinds.push(cfg.isDetailed ? 'voucher_header' : 'normal');

    if (cfg.isDetailed && r.entriesSummary) {
      for (const part of r.entriesSummary.split('|').map((s) => s.trim()).filter(Boolean)) {
        outRows.push(padRow('', `  ${part}`, '', '', '', '', '', ''));
        rowKinds.push('dr_cr_child');
      }
    }
    if (cfg.isDetailed && r.narration) {
      outRows.push(padRow('', `  Narration: ${r.narration}`, '', '', '', '', '', ''));
      rowKinds.push('narration');
    }
  }

  outRows.push(
    padRow(
      '',
      `Closing Balance (${rows.length} transactions)`,
      '',
      '',
      (totalDrPaise / 100).toFixed(2),
      (totalCrPaise / 100).toFixed(2),
      fmtDrCr(closingPaise),
      '',
    ),
  );
  rowKinds.push('total');

  return {
    headers,
    columnTypes,
    rows: outRows,
    rowKinds,
    transactionRowCount: rows.length,
    appliedFilterSummary,
  };
}

export function buildDayBookExportData(params: {
  filtered: Voucher[];
  cfg: DayBookF12Config;
  totalFilteredPaise?: number;
  appliedFilterSummary?: string;
}): RegisterExportPayload {
  const { filtered, cfg, appliedFilterSummary } = params;
  const ordered = [...filtered].sort((a, b) =>
    compareVouchersChronological(a, b, cfg.sortOrder === 'date_desc' ? 'desc' : 'asc'),
  );

  // Detailed Day Book / Journal Register: stacked Dr & Cr columns (industry / CA standard)
  if (cfg.isDetailed) {
    const headers: string[] = ['Date', 'Particulars (Dr / Cr Ledgers)', 'Vch Type', 'Vch No', 'Debit (₹)', 'Credit (₹)'];
    const columnTypes: ExportCellType[] = ['date', 'text', 'text', 'id', 'money', 'money'];
    const rows: Array<Array<string | number>> = [];
    const rowKinds: XlsxRowKind[] = [];

    let grandDrPaise = 0;
    let grandCrPaise = 0;

    for (const v of ordered) {
      const drEntries = (v.entries || []).filter((e) => e.type === 'Dr');
      const crEntries = (v.entries || []).filter((e) => e.type === 'Cr');
      const firstDr = drEntries[0];
      const headerLabel = v.partyName || firstDr?.ledgerName || v.voucherType;

      // 1. Voucher Header Row (wrapped date, bold highlight, voucher ID as text)
      rows.push([
        v.date,
        v.isCancelled ? `${headerLabel} [CANCELLED]` : headerLabel,
        v.voucherType,
        String(v.voucherNumber || ''),
        '',
        '',
      ]);
      rowKinds.push('voucher_header');

      // 2. Stacked Debit (Dr) rows first, then Credit (Cr) rows — pure numeric columns
      for (const e of [...drEntries, ...crEntries]) {
        const amt = Math.round(e.amountPaise || 0);
        if (!v.isCancelled) {
          if (e.type === 'Dr') grandDrPaise += amt;
          else grandCrPaise += amt;
        }
        rows.push([
          v.date,
          `${e.type} | ${e.ledgerName || e.ledgerId}`,
          v.voucherType,
          String(v.voucherNumber || ''),
          e.type === 'Dr' ? fmtMoneyOrBlank(amt) : '',
          e.type === 'Cr' ? fmtMoneyOrBlank(amt) : '',
        ]);
        rowKinds.push('dr_cr_child');
      }

      // 3. Optional Stock / GST summary sub-row if invoice has stock lines
      if ((v.subtotalPaise || 0) > 0 && ((v.cgstTotalPaise || 0) + (v.sgstTotalPaise || 0) + (v.igstTotalPaise || 0) > 0)) {
        const gstBreakup = `  GST Breakup — Taxable: ₹${((v.subtotalPaise || 0) / 100).toFixed(2)} | CGST: ₹${((v.cgstTotalPaise || 0) / 100).toFixed(2)} | SGST: ₹${((v.sgstTotalPaise || 0) / 100).toFixed(2)} | IGST: ₹${((v.igstTotalPaise || 0) / 100).toFixed(2)}`;
        rows.push([v.date, gstBreakup.trim(), v.voucherType, String(v.voucherNumber || ''), '', '']);
        rowKinds.push('narration');
      }

      // 4. Wrapped Narration sub-row
      if (cfg.showNarration && v.narration) {
        rows.push([v.date, `Narration: ${v.narration}`, v.voucherType, String(v.voucherNumber || ''), '', '']);
        rowKinds.push('narration');
      }
    }

    rows.push([
      '',
      `GRAND TOTAL (${ordered.length} filtered vouchers)`,
      '',
      '',
      (grandDrPaise / 100).toFixed(2),
      (grandCrPaise / 100).toFixed(2),
    ]);
    rowKinds.push('total');

    return {
      headers,
      columnTypes,
      rows,
      rowKinds,
      transactionRowCount: ordered.length,
      appliedFilterSummary,
    };
  }

  // Summary Mode Day Book
  const headers: string[] = ['Date', 'Vch Type', 'Vch No', 'Particulars / Party', 'Amount (₹)'];
  const columnTypes: ExportCellType[] = ['date', 'text', 'id', 'text', 'money'];
  if (cfg.showNarration) {
    headers.push('Narration');
    columnTypes.push('text');
  }

  let sumPaise = 0;
  const rows: Array<Array<string | number>> = [];
  const rowKinds: XlsxRowKind[] = [];

  for (const v of ordered) {
    if (!v.isCancelled) sumPaise += Math.round(v.totalAmountPaise || 0);
    const r: Array<string | number> = [
      v.date,
      v.voucherType,
      String(v.voucherNumber || ''),
      v.partyName || v.entries[0]?.ledgerName || '',
      fmtMoneyOrBlank(v.totalAmountPaise),
    ];
    if (cfg.showNarration) r.push(v.narration || '');
    rows.push(r);
    rowKinds.push('normal');
  }

  const totalRow: Array<string | number> = ['', '', '', `TOTAL (${ordered.length} vouchers)`, (sumPaise / 100).toFixed(2)];
  if (cfg.showNarration) totalRow.push('');
  rows.push(totalRow);
  rowKinds.push('total');

  return { headers, columnTypes, rows, rowKinds, transactionRowCount: ordered.length, appliedFilterSummary };
}
