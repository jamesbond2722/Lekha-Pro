/**
 * gstr2bCommitHandlers.ts
 * ---------------------------------------------------------------------------
 * Split from gstr2bDomainHandlers.ts (Batch 3). Write handlers:
 * saveGstr2bImport, runGstr2bMatch, setGstr2bAction, exportGstr2bCsv,
 * postItcReversalJournal.
 * ---------------------------------------------------------------------------
 */
import { randomUUID } from 'node:crypto';
import type { Database as SqliteDatabase } from 'better-sqlite3';
import { matchGstr2bToBooks } from '../../engine/gst/gstr2bMatcherEngine';
import type { MatchedRow, BooksInvoiceRecord } from '../../engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../engine/gst/gstr2bJsonParser';
import type { GstHeadAmounts } from '../../../src/shared/gstBatch2Types';
import type { Rule42Result, Rule43Result, Rule37Result, Rule37AResult } from '../../../src/shared/gstBatch3Types';

export interface HandlerContext {
  db: SqliteDatabase;
  performedBy: string;
}

export interface ItcReversalPeriodData {
  rule42: Rule42Result | null;
  rule43: Rule43Result | null;
  rule37Runs: Rule37Result[];
  rule37ARuns: Rule37AResult[];
  totalReversalPaise: number;
}

function normalize(s: string): string {
  return (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function paiseToRupee(paise: number): string {
  return (paise / 100).toFixed(2);
}

function periodToDate(period: string): string {
  const mm = period.slice(0, 2);
  const yyyy = period.slice(2);
  const lastDay = new Date(Date.UTC(Number(yyyy), Number(mm), 0)).getUTCDate();
  return `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
}

export function saveGstr2bImport(
  ctx: HandlerContext,
  period: string,
  records: ParsedGstr2bRecord[],
): { ok: boolean; imported: number; skipped: number } {
  let imported = 0; let skipped = 0;
  const tx = ctx.db.transaction(() => {
    const upsert = ctx.db.prepare(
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
        const info = upsert.run(id, r.gstin, r.supplierName, r.invoiceNo, r.invoiceDate, r.invoiceType, r.invoiceValuePaise, r.taxableValuePaise, r.igstPaise, r.cgstPaise, r.sgstPaise, r.cessPaise, period, 'in_2b_only', 'in_2b_only', r.gstin, r.docSection, new Date().toISOString());
        if (info.changes > 0) imported++; else skipped++;
      } catch { skipped++; }
    }
  });
  tx();
  return { ok: true, imported, skipped };
}

export function runGstr2bMatch(
  ctx: HandlerContext,
  period: string,
  booksRecords: BooksInvoiceRecord[],
): ReturnType<typeof matchGstr2bToBooks> {
  const existing = ctx.db.prepare(
    `SELECT * FROM gstr2b_reconciliations WHERE filing_period = ?`,
  ).all(period) as Array<Record<string, unknown>>;
  // Note: full row->MatchedRow reconstruction lives in gstr2bLoadHandlers.
  // For matching we only need the 2B side deduplicated.
  const twoBRecords = existing
    .filter((r) => r.taxable_value_paise != null)
    .map((r) => ({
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
    }));
  const deduped = twoBRecords.filter((v, i, a) =>
    a.findIndex((x) => x.invoiceNo === v.invoiceNo && x.invoiceDate === v.invoiceDate && x.gstin === v.gstin) === i,
  );
  return matchGstr2bToBooks({
    twoBRecords: deduped,
    booksRecords,
    filingPeriod: period,
    existingRows: existing as unknown as MatchedRow[],
  });
}

export function setGstr2bAction(
  ctx: HandlerContext,
  row: MatchedRow,
  action: 'accept' | 'reject' | 'hold' | 'reverse' | 'reclaim' | null,
): { ok: boolean } {
  const id = `${row.filingPeriod}::${row.docSection}::${row.supplierGstin}::${row.normalizedInvoiceNo}::${row.invoiceDate}`;
  ctx.db.prepare(`UPDATE gstr2b_reconciliations SET action_taken = ? WHERE id = ?`).run(action, id);
  return { ok: true };
}

export function exportGstr2bCsv(
  ctx: HandlerContext,
  period: string,
  sanitizeCsvCell: (s: string) => string,
): { ok: boolean; csv: string } {
  const rows = ctx.db.prepare(
    `SELECT * FROM gstr2b_reconciliations WHERE filing_period = ? ORDER BY supplier_gstin, invoice_date DESC`,
  ).all(period) as Array<Record<string, unknown>>;
  const header = ['filing_period', 'doc_section', 'supplier_gstin', 'supplier_name', 'invoice_no', 'invoice_date', 'invoice_type', 'invoice_value', 'taxable_value', 'igst', 'cgst', 'sgst', 'cess', 'bucket', 'action_taken'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([
      sanitizeCsvCell(String(r.filing_period ?? '')),
      sanitizeCsvCell(String(r.doc_section ?? '')),
      sanitizeCsvCell(String(r.supplier_gstin ?? r.gstin ?? '')),
      sanitizeCsvCell(String(r.supplier_name ?? '')),
      sanitizeCsvCell(String(r.invoice_no ?? '')),
      sanitizeCsvCell(String(r.invoice_date ?? '')),
      sanitizeCsvCell(String(r.invoice_type ?? '')),
      paiseToRupee(Number(r.invoice_value_paise ?? 0)),
      paiseToRupee(Number(r.taxable_value_paise ?? 0)),
      paiseToRupee(Number(r.igst_paise ?? 0)),
      paiseToRupee(Number(r.cgst_paise ?? 0)),
      paiseToRupee(Number(r.sgst_paise ?? 0)),
      paiseToRupee(Number(r.cess_paise ?? 0)),
      sanitizeCsvCell(String(r.status ?? '')),
      sanitizeCsvCell(String(r.action_taken ?? '')),
    ].join(','));
  }
  return { ok: true, csv: lines.join('\r\n') };
}

export function postItcReversalJournal(
  ctx: HandlerContext,
  period: string,
  ruleCode: 'RULE_42' | 'RULE_42_ANNUAL' | 'RULE_43' | 'RULE_37' | 'RULE_37A',
  reversal: GstHeadAmounts,
  narration: string,
): { ok: boolean; journalVoucherId?: string; error?: string } {
  const total = reversal.igstPaise + reversal.cgstPaise + reversal.sgstPaise + reversal.cessPaise;
  if (total === 0) return { ok: false, error: 'Reversal amount is zero â€” nothing to post.' };
  if (total < 0) return { ok: false, error: 'Reversal amount must be non-negative.' };
  const tx = ctx.db.transaction(() => {
    const voucherId = `vch_itc_rev_${period}_${ruleCode}_${Date.now()}`;
    const voucherNumber = `ITC-REV-${period}-${ruleCode}-${Date.now()}`;
    ctx.db.prepare(
      `INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, narration, subtotal_paise, cgst_paise, sgst_paise, igst_paise, total_paise, is_cancelled, created_at, updated_at)
       VALUES (?, 'journal', 'Journal', ?, ?, ?, 0, ?, ?, ?, ?, 0, ?, ?)`,
    ).run(voucherId, voucherNumber, periodToDate(period), narration, reversal.cgstPaise, reversal.sgstPaise, reversal.igstPaise, total, new Date().toISOString(), new Date().toISOString());
    const insertEntry = ctx.db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise, voucher_date) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    insertEntry.run(`${voucherId}_dr`, voucherId, 0, 'LEDGER_ITC_REVERSAL_EXPENSE', 'Dr', total, periodToDate(period));
    let i = 1;
    if (reversal.igstPaise > 0) insertEntry.run(`${voucherId}_igst`, voucherId, i++, 'GST_INPUT_IGST', 'Cr', reversal.igstPaise, periodToDate(period));
    if (reversal.cgstPaise > 0) insertEntry.run(`${voucherId}_cgst`, voucherId, i++, 'GST_INPUT_CGST', 'Cr', reversal.cgstPaise, periodToDate(period));
    if (reversal.sgstPaise > 0) insertEntry.run(`${voucherId}_sgst`, voucherId, i++, 'GST_INPUT_SGST', 'Cr', reversal.sgstPaise, periodToDate(period));
    if (reversal.cessPaise > 0) insertEntry.run(`${voucherId}_cess`, voucherId, i++, 'GST_INPUT_CESS', 'Cr', reversal.cessPaise, periodToDate(period));
    ctx.db.prepare(
      `INSERT INTO gst_itc_reversal_runs (id, period, rule_code, total_reversed_paise, igst_reversed_paise, cgst_reversed_paise, sgst_reversed_paise, cess_reversed_paise, journal_voucher_id, created_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(`run_${voucherId}`, period, ruleCode, total, reversal.igstPaise, reversal.cgstPaise, reversal.sgstPaise, reversal.cessPaise, voucherId, new Date().toISOString(), `Posted by ${ctx.performedBy}`);
    return voucherId;
  });
  try {
    const journalVoucherId = tx();
    return { ok: true, journalVoucherId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}