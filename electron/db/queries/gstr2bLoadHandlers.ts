/**
 * gstr2bLoadHandlers.ts
 * ---------------------------------------------------------------------------
 * Split from gstr2bDomainHandlers.ts (Batch 3). Read-only handlers:
 * loadGstr2bRows, loadBooksFor2b, loadItcReversalPeriod.
 * ---------------------------------------------------------------------------
 */
import type { Database as SqliteDatabase } from 'better-sqlite3';
import type { MatchedRow, BooksInvoiceRecord } from '../../engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../engine/gst/gstr2bJsonParser';
import type { ItcReversalPeriodData } from './gstr2bCommitHandlers';

export interface HandlerContext {
  db: SqliteDatabase;
  performedBy: string;
}

function normalize(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function rowToMatched(r: Record<string, unknown>): MatchedRow {
  const hasTwoB = r.taxable_value_paise != null;
  return {
    filingPeriod: String(r.filing_period ?? ''),
    docSection: (String(r.doc_section ?? 'B2B') as MatchedRow['docSection']),
    supplierGstin: String(r.supplier_gstin ?? r.gstin ?? ''),
    normalizedInvoiceNo: normalize(String(r.invoice_no ?? '')),
    invoiceDate: String(r.invoice_date ?? ''),
    twoB: hasTwoB ? {
      gstin: String(r.supplier_gstin ?? r.gstin ?? ''),
      supplierName: (r.supplier_name as string | null) ?? null,
      invoiceNo: String(r.invoice_no ?? ''),
      invoiceDate: String(r.invoice_date ?? ''),
      invoiceType: (String(r.invoice_type ?? 'R') as ParsedGstr2bRecord['invoiceType']),
      invoiceValuePaise: Number(r.invoice_value_paise ?? 0),
      taxableValuePaise: Number(r.taxable_value_paise ?? 0),
      igstPaise: Number(r.igst_paise ?? 0),
      cgstPaise: Number(r.cgst_paise ?? 0),
      sgstPaise: Number(r.sgst_paise ?? 0),
      cessPaise: Number(r.cess_paise ?? 0),
      filingPeriod: String(r.filing_period ?? ''),
      docSection: (String(r.doc_section ?? 'B2B') as ParsedGstr2bRecord['docSection']),
      itcAvailable: true,
    } : null,
    books: r.matched_voucher_id ? {
      voucherId: String(r.matched_voucher_id),
      supplierGstin: String(r.supplier_gstin ?? ''),
      invoiceNo: String(r.invoice_no ?? ''),
      invoiceDate: String(r.invoice_date ?? ''),
      taxablePaise: Number(r.taxable_value_paise ?? 0),
      igstPaise: Number(r.igst_paise ?? 0),
      cgstPaise: Number(r.cgst_paise ?? 0),
      sgstPaise: Number(r.sgst_paise ?? 0),
      cessPaise: Number(r.cess_paise ?? 0),
      isRcm: false,
      isCancelled: false,
    } : null,
    matchBucket: (String(r.status ?? 'in_2b_only') as MatchedRow['matchBucket']),
    actionTaken: (r.action_taken as MatchedRow['actionTaken']) ?? null,
    cnPendingPeriods: Number(r.cn_pending_periods ?? 0),
    declaredReversalPaise: Number(r.declared_reversal_paise ?? 0),
    taxableDeltaPaise: 0,
    daysDelta: 0,
    warnings: [],
  };
}

export function loadGstr2bRows(ctx: HandlerContext, period: string): MatchedRow[] {
  const rows = ctx.db.prepare(
    `SELECT * FROM gstr2b_reconciliations WHERE filing_period = ? ORDER BY supplier_gstin, invoice_date DESC`,
  ).all(period) as Array<Record<string, unknown>>;
  return rows.map(rowToMatched);
}

function endOfMonthIso(year: number, month: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

export function loadBooksFor2b(ctx: HandlerContext, period: string): BooksInvoiceRecord[] {
  const mm = period.slice(0, 2);
  const yyyy = period.slice(2);
  const fromIso = `${yyyy}-${mm}-01`;
  const toIso = endOfMonthIso(Number(yyyy), Number(mm));
  const rows = ctx.db.prepare(
    `SELECT v.id AS voucher_id, l.gstin AS supplier_gstin, v.voucher_number AS invoice_no,
            v.date AS invoice_date,
            COALESCE(SUM(sm.amount_paise), v.subtotal_paise) AS taxable,
            COALESCE(SUM(sm.igst_paise), v.igst_paise) AS igst,
            COALESCE(SUM(sm.cgst_paise), v.cgst_paise) AS cgst,
            COALESCE(SUM(sm.sgst_paise), v.sgst_paise) AS sgst,
            0 AS cess, v.is_rcm AS is_rcm, v.is_cancelled AS is_cancelled
     FROM vouchers v
     LEFT JOIN ledgers l ON l.id = v.party_ledger_id
     LEFT JOIN stock_movements sm ON sm.voucher_id = v.id
     WHERE v.voucher_type IN ('Purchase', 'Purchase Return', 'Debit Note')
       AND v.date BETWEEN ? AND ?
     GROUP BY v.id`,
  ).all(fromIso, toIso) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    voucherId: String(r.voucher_id),
    supplierGstin: String(r.supplier_gstin ?? ''),
    invoiceNo: String(r.invoice_no ?? ''),
    invoiceDate: String(r.invoice_date ?? ''),
    taxablePaise: Number(r.taxable ?? 0),
    igstPaise: Number(r.igst ?? 0),
    cgstPaise: Number(r.cgst ?? 0),
    sgstPaise: Number(r.sgst ?? 0),
    cessPaise: Number(r.cess ?? 0),
    isRcm: Number(r.is_rcm ?? 0) === 1,
    isCancelled: Number(r.is_cancelled ?? 0) === 1,
  }));
}

export function loadItcReversalPeriod(ctx: HandlerContext, period: string): ItcReversalPeriodData {
  const runs = ctx.db.prepare(`SELECT * FROM gst_itc_reversal_runs WHERE period = ?`).all(period) as Array<Record<string, unknown>>;
  const totalReversal = runs.reduce((s, r) => s + Number(r.total_reversed_paise ?? 0), 0);
  return { rule42: null, rule43: null, rule37Runs: [], rule37ARuns: [], totalReversalPaise: totalReversal };
}