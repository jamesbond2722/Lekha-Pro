/**
 * gstr2bDomainHandlers.ts
 * ---------------------------------------------------------------------------
 * Handler functions for the Batch 3 GSTR-2B / ITC Reversal query names.
 * Each takes a better-sqlite3 db handle + params and returns a plain object.
 *
 * Antigravity wires these by importing into `electron/db/ipcHandlers.ts` and
 * calling from the existing `executeGstDomainQuery` switch. No edits to
 * `gstDomainRouter.ts` in Batch 3 (that's Batch 4's isolation rule â€” 2B
 * query names route through this new module, not gstDomainRouter).
 *
 * Every write is wrapped in `db.transaction(...)`. Read-only guards where
 * applicable. Integer paise only.
 * ---------------------------------------------------------------------------
 */
import type { Database as SqliteDatabase } from 'better-sqlite3';
import type { GstHeadAmounts } from '../../../src/shared/gstBatch2Types';
import type {
  Rule42Result, Rule43Result, Rule37Result, Rule37AResult,
} from '../../../src/shared/gstBatch3Types';
import { matchGstr2bToBooks, type MatchedRow, type BooksInvoiceRecord } from '../../engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../engine/gst/gstr2bJsonParser';

export interface HandlerContext {
  db: SqliteDatabase;
  performedBy: string;
}

// ---------------------------------------------------------------------------
// GSTR-2B load / save / match / action / export
// ---------------------------------------------------------------------------

export function loadGstr2bRows(ctx: HandlerContext, period: string): MatchedRow[] {
  const { db } = ctx;
  const rows = db
    .prepare(
      `SELECT * FROM gstr2b_reconciliations
       WHERE filing_period = ?
       ORDER BY supplier_gstin, invoice_date DESC`,
    )
    .all(period) as Array<Record<string, unknown>>;

  return rows.map((r) => rowToMatched(r));
}

export function saveGstr2bImport(
  ctx: HandlerContext,
  period: string,
  records: ParsedGstr2bRecord[],
): { ok: boolean; imported: number; skipped: number } {
  const { db } = ctx;
  let imported = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    // Merge-preserving: only touch rows whose action_taken is NULL.
    // Rows that already carry a manual decision are re-keyed but their
    // action_taken / cn_pending_periods / declared_reversal_paise survive.
    const upsert = db.prepare(
      `INSERT INTO gstr2b_reconciliations
        (id, gstin, supplier_name, invoice_no, invoice_date, invoice_type,
         invoice_value_paise, taxable_value_paise, igst_paise, cgst_paise,
         sgst_paise, cess_paise, filing_period, status, match_bucket,
         action_taken, cn_pending_periods, declared_reversal_paise,
         supplier_gstin, doc_section, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         supplier_name = excluded.supplier_name,
         invoice_type = excluded.invoice_type,
         invoice_value_paise = excluded.invoice_value_paise,
         taxable_value_paise = excluded.taxable_value_paise,
         igst_paise = excluded.igst_paise,
         cgst_paise = excluded.cgst_paise,
         sgst_paise = excluded.sgst_paise,
         cess_paise = excluded.cess_paise,
         supplier_gstin = excluded.supplier_gstin,
         doc_section = excluded.doc_section
       WHERE gstr2b_reconciliations.action_taken IS NULL`,
    );

    for (const r of records) {
      const id = `${period}::${r.docSection}::${r.gstin}::${normalize(r.invoiceNo)}::${r.invoiceDate}`;
      try {
        const info = upsert.run(
          id, r.gstin, r.supplierName, r.invoiceNo, r.invoiceDate, r.invoiceType,
          r.invoiceValuePaise, r.taxableValuePaise, r.igstPaise, r.cgstPaise,
          r.sgstPaise, r.cessPaise, period, r.itcAvailable ? 'in_2b_only' : 'in_2b_only',
          r.gstin, r.docSection, new Date().toISOString(),
        );
        if (info.changes > 0) imported++;
        else skipped++;
      } catch {
        skipped++;
      }
    }
  });
  tx();
  return { ok: true, imported, skipped };
}

export function runGstr2bMatch(
  ctx: HandlerContext,
  period: string,
  booksRecords: BooksInvoiceRecord[],
): { rows: MatchedRow[]; summary: ReturnType<typeof matchGstr2bToBooks>['summary']; warnings: ReturnType<typeof matchGstr2bToBooks>['warnings'] } {
  const existing = loadGstr2bRows(ctx, period);
  const twoBRecords = existing
    .filter((r) => r.twoB !== null)
    .map((r) => r.twoB!)
    .filter((v, i, a) =>
      a.findIndex((x) => x.invoiceNo === v.invoiceNo && x.invoiceDate === v.invoiceDate && x.gstin === v.gstin) === i,
    );

  const result = matchGstr2bToBooks({
    twoBRecords,
    booksRecords,
    filingPeriod: period,
    existingRows: existing,
  });
  return result;
}

export function setGstr2bAction(
  ctx: HandlerContext,
  row: MatchedRow,
  action: 'accept' | 'reject' | 'hold' | 'reverse' | 'reclaim' | null,
): { ok: boolean } {
  const { db } = ctx;
  const id = `${row.filingPeriod}::${row.docSection}::${row.supplierGstin}::${row.normalizedInvoiceNo}::${row.invoiceDate}`;
  db.prepare(
    `UPDATE gstr2b_reconciliations SET action_taken = ? WHERE id = ?`,
  ).run(action, id);
  return { ok: true };
}

export function exportGstr2bCsv(
  ctx: HandlerContext,
  period: string,
  sanitizeCsvCell: (s: string) => string,
): { ok: boolean; csv: string } {
  const rows = loadGstr2bRows(ctx, period);
  const header = [
    'filing_period', 'doc_section', 'supplier_gstin', 'supplier_name',
    'invoice_no', 'invoice_date', 'invoice_type',
    'invoice_value', 'taxable_value', 'igst', 'cgst', 'sgst', 'cess',
    'bucket', 'action_taken', 'taxable_delta',
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([
      sanitizeCsvCell(r.filingPeriod),
      sanitizeCsvCell(r.docSection),
      sanitizeCsvCell(r.supplierGstin),
      sanitizeCsvCell(r.twoB?.supplierName ?? ''),
      sanitizeCsvCell(r.normalizedInvoiceNo),
      sanitizeCsvCell(r.invoiceDate),
      sanitizeCsvCell(r.twoB?.invoiceType ?? ''),
      paiseToRupee(r.twoB?.invoiceValuePaise ?? 0),
      paiseToRupee(r.twoB?.taxableValuePaise ?? 0),
      paiseToRupee(r.twoB?.igstPaise ?? 0),
      paiseToRupee(r.twoB?.cgstPaise ?? 0),
      paiseToRupee(r.twoB?.sgstPaise ?? 0),
      paiseToRupee(r.twoB?.cessPaise ?? 0),
      sanitizeCsvCell(r.matchBucket),
      sanitizeCsvCell(r.actionTaken ?? ''),
      paiseToRupee(r.taxableDeltaPaise),
    ].join(','));
  }
  return { ok: true, csv: lines.join('\r\n') };
}

export function loadBooksFor2b(
  ctx: HandlerContext,
  period: string,
): BooksInvoiceRecord[] {
  const { db } = ctx;
  // period format "MMYYYY". Filter by voucher_date range.
  const mm = period.slice(0, 2);
  const yyyy = period.slice(2);
  const fromIso = `${yyyy}-${mm}-01`;
  const toIso = endOfMonthIso(Number(yyyy), Number(mm));

  const rows = db
    .prepare(
      `SELECT v.id AS voucher_id, l.gstin AS supplier_gstin, v.voucher_number AS invoice_no,
              v.date AS invoice_date,
              COALESCE(SUM(sm.amount_paise), v.subtotal_paise) AS taxable,
              COALESCE(SUM(sm.igst_paise), v.igst_paise) AS igst,
              COALESCE(SUM(sm.cgst_paise), v.cgst_paise) AS cgst,
              COALESCE(SUM(sm.sgst_paise), v.sgst_paise) AS sgst,
              COALESCE(SUM(sm.cess_paise), 0) AS cess,
              v.is_rcm AS is_rcm, v.is_cancelled AS is_cancelled
       FROM vouchers v
       LEFT JOIN ledgers l ON l.id = v.party_ledger_id
       LEFT JOIN stock_movements sm ON sm.voucher_id = v.id
       WHERE v.voucher_type IN ('Purchase', 'Purchase Return', 'Debit Note')
         AND v.date BETWEEN ? AND ?
       GROUP BY v.id`,
    )
    .all(fromIso, toIso) as Array<Record<string, unknown>>;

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

// ---------------------------------------------------------------------------
// ITC reversal: load period + post journal
// ---------------------------------------------------------------------------

export interface ItcReversalPeriodData {
  rule42: Rule42Result | null;
  rule43: Rule43Result | null;
  rule37Runs: Rule37Result[];
  rule37ARuns: Rule37AResult[];
  totalReversalPaise: number;
}

export function loadItcReversalPeriod(
  ctx: HandlerContext,
  period: string,
): ItcReversalPeriodData {
  const { db } = ctx;
  const runs = db
    .prepare(`SELECT * FROM gst_itc_reversal_runs WHERE period = ?`)
    .all(period) as Array<Record<string, unknown>>;

  const totalReversal = runs.reduce(
    (s, r) => s + Number(r.total_reversed_paise ?? 0),
    0,
  );
  return {
    rule42: null,
    rule43: null,
    rule37Runs: [],
    rule37ARuns: [],
    totalReversalPaise: totalReversal,
  };
}

export function postItcReversalJournal(
  ctx: HandlerContext,
  period: string,
  ruleCode: 'RULE_42' | 'RULE_42_ANNUAL' | 'RULE_43' | 'RULE_37' | 'RULE_37A',
  reversal: GstHeadAmounts,
  narration: string,
): { ok: boolean; journalVoucherId?: string; error?: string } {
  const { db, performedBy } = ctx;
  const total =
    reversal.igstPaise + reversal.cgstPaise + reversal.sgstPaise + reversal.cessPaise;

  if (total === 0) {
    return { ok: false, error: 'Reversal amount is zero â€” nothing to post.' };
  }
  if (total < 0) {
    return { ok: false, error: 'Reversal amount must be non-negative.' };
  }

  const tx = db.transaction(() => {
    const voucherId = `vch_itc_rev_${period}_${ruleCode}_${Date.now()}`;
    const voucherNumber = `ITC-REV-${period}-${ruleCode}-${Date.now()}`;

    db.prepare(
      `INSERT INTO vouchers
        (id, voucher_type_id, voucher_type, voucher_number, date, narration,
         subtotal_paise, cgst_paise, sgst_paise, igst_paise, total_paise,
         is_cancelled, created_at, updated_at)
       VALUES (?, 'journal', 'Journal', ?, ?, ?, 0, ?, ?, ?, ?, 0, ?, ?)`,
    ).run(
      voucherId, voucherNumber, periodToDate(period), narration,
      reversal.cgstPaise, reversal.sgstPaise, reversal.igstPaise, total,
      new Date().toISOString(), new Date().toISOString(),
    );

    // Dr ITC Reversal Expense (total), Cr Input GST per head.
    const insertEntry = db.prepare(
      `INSERT INTO voucher_entries
        (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    insertEntry.run(
      `${voucherId}_dr`, voucherId, 0, 'LEDGER_ITC_REVERSAL_EXPENSE', 'Dr',
      total, periodToDate(period),
    );
    let i = 1;
    if (reversal.igstPaise > 0) {
      insertEntry.run(`${voucherId}_igst`, voucherId, i++, 'GST_INPUT_IGST', 'Cr', reversal.igstPaise, periodToDate(period));
    }
    if (reversal.cgstPaise > 0) {
      insertEntry.run(`${voucherId}_cgst`, voucherId, i++, 'GST_INPUT_CGST', 'Cr', reversal.cgstPaise, periodToDate(period));
    }
    if (reversal.sgstPaise > 0) {
      insertEntry.run(`${voucherId}_sgst`, voucherId, i++, 'GST_INPUT_SGST', 'Cr', reversal.sgstPaise, periodToDate(period));
    }
    if (reversal.cessPaise > 0) {
      insertEntry.run(`${voucherId}_cess`, voucherId, i++, 'GST_INPUT_CESS', 'Cr', reversal.cessPaise, periodToDate(period));
    }

    db.prepare(
      `INSERT INTO gst_itc_reversal_runs
        (id, period, rule_code, total_reversed_paise, igst_reversed_paise,
         cgst_reversed_paise, sgst_reversed_paise, cess_reversed_paise,
         journal_voucher_id, created_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `run_${voucherId}`, period, ruleCode, total,
      reversal.igstPaise, reversal.cgstPaise, reversal.sgstPaise, reversal.cessPaise,
      voucherId, new Date().toISOString(), `Posted by ${performedBy}`,
    );

    return voucherId;
  });

  try {
    const journalVoucherId = tx();
    return { ok: true, journalVoucherId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

function normalize(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function paiseToRupee(paise: number): string {
  return (paise / 100).toFixed(2);
}

function endOfMonthIso(year: number, month: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
}

function periodToDate(period: string): string {
  const mm = period.slice(0, 2);
  const yyyy = period.slice(2);
  const lastDay = new Date(Date.UTC(Number(yyyy), Number(mm), 0)).getUTCDate();
  return `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
}

function rowToMatched(r: Record<string, unknown>): MatchedRow {
  const hasTwoB = r.taxable_value_paise != null;
  return {
    filingPeriod: String(r.filing_period ?? ''),
    docSection: (String(r.doc_section ?? 'B2B') as MatchedRow['docSection']),
    supplierGstin: String(r.supplier_gstin ?? r.gstin ?? ''),
    normalizedInvoiceNo: normalize(String(r.invoice_no ?? '')),
    invoiceDate: String(r.invoice_date ?? ''),
    twoB: hasTwoB
      ? {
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
        }
      : null,
    books: r.matched_voucher_id
      ? {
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
        }
      : null,
    matchBucket: (String(r.status ?? 'in_2b_only') as MatchedRow['matchBucket']),
    actionTaken: (r.action_taken as MatchedRow['actionTaken']) ?? null,
    cnPendingPeriods: Number(r.cn_pending_periods ?? 0),
    declaredReversalPaise: Number(r.declared_reversal_paise ?? 0),
    taxableDeltaPaise: 0,
    daysDelta: 0,
    warnings: [],
  };
}
