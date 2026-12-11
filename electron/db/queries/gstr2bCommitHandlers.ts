import type { Database as SqliteDatabase } from 'better-sqlite3';
import { matchGstr2bToBooks } from '../../engine/gst/gstr2bMatcherEngine';
import type { MatchedRow, BooksInvoiceRecord } from '../../engine/gst/gstr2bMatcherEngine';
import type { ParsedGstr2bRecord } from '../../engine/gst/gstr2bJsonParser';
import type { GstHeadAmounts } from '../../../src/shared/gstBatch2Types';
import type { Rule42Result, Rule43Result, Rule37Result, Rule37AResult } from '../../../src/shared/gstBatch3Types';
import { postVoucher } from '../../engine/postVoucher';
import { getCompanyPrefs } from '../../engine/companyPrefsEngine';
import {
  buildItcReversalVoucherInput,
  type ItcReversalLedgerMapping,
} from '../../engine/gst/itcReversalJournalBuilder';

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
  postedVoucher?: { voucherId: string; voucherNumber: string; postedDate: string } | null;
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
  replaceExisting = true,
): { ok: boolean; imported: number; skipped: number; replaced: number } {
  let imported = 0;
  let skipped = 0;
  let replaced = 0;

  const tx = ctx.db.transaction(() => {
    if (replaceExisting) {
      const del = ctx.db.prepare(
        `DELETE FROM gstr2b_reconciliations WHERE filing_period = ? AND action_taken IS NULL`
      ).run(period);
      replaced = Number(del.changes || 0);
    }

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
        const info = upsert.run(
          id, r.gstin, r.supplierName, r.invoiceNo, r.invoiceDate, r.invoiceType,
          r.invoiceValuePaise, r.taxableValuePaise, r.igstPaise, r.cgstPaise,
          r.sgstPaise, r.cessPaise, period, 'in_2b_only', 'in_2b_only',
          r.gstin, r.docSection, new Date().toISOString()
        );
        if (info.changes > 0) imported++;
        else skipped++;
      } catch {
        skipped++;
      }
    }
  });
  tx();
  return { ok: true, imported, skipped, replaced };
}

export function runGstr2bMatch(
  ctx: HandlerContext,
  period: string,
  booksRecords: BooksInvoiceRecord[],
): ReturnType<typeof matchGstr2bToBooks> {
  const existing = ctx.db.prepare(
    `SELECT * FROM gstr2b_reconciliations WHERE filing_period = ?`,
  ).all(period) as Array<Record<string, unknown>>;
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
  mappingOverride?: ItcReversalLedgerMapping,
): { ok: boolean; journalVoucherId?: string; voucherNumber?: string; error?: string } {
  // 1. Idempotency check: block duplicate active posting for the same period + rule
  const existingRun = ctx.db.prepare(`
    SELECT r.journal_voucher_id, v.voucher_number, v.date
    FROM gst_itc_reversal_runs r
    JOIN vouchers v ON v.id = r.journal_voucher_id
    WHERE r.period = ? AND r.rule_code = ? AND COALESCE(v.is_cancelled, 0) = 0
    LIMIT 1
  `).get(period, ruleCode) as { journal_voucher_id: string; voucher_number: string; date: string } | undefined;

  if (existingRun) {
    const dmy = existingRun.date.split('-').reverse().join('-');
    return {
      ok: false,
      error: `Already posted on ${dmy}, voucher no. ${existingRun.voucher_number}. Cancel that voucher first if you need to repost.`,
    };
  }

  // 2. Resolve explicit company ledger mapping (never hard-code fake ledger IDs)
  const prefs = getCompanyPrefs(ctx.db) as Record<string, unknown>;
  const savedMapping = (prefs['gst.itcReversalMapping'] || {}) as Partial<ItcReversalLedgerMapping>;
  const mapping: ItcReversalLedgerMapping = {
    expenseLedgerId: mappingOverride?.expenseLedgerId || savedMapping.expenseLedgerId || '',
    expenseLedgerName: mappingOverride?.expenseLedgerName || savedMapping.expenseLedgerName || 'ITC Reversal',
    inputIgstLedgerId: mappingOverride?.inputIgstLedgerId || savedMapping.inputIgstLedgerId || '',
    inputIgstLedgerName: mappingOverride?.inputIgstLedgerName || savedMapping.inputIgstLedgerName || 'Input IGST',
    inputCgstLedgerId: mappingOverride?.inputCgstLedgerId || savedMapping.inputCgstLedgerId || '',
    inputCgstLedgerName: mappingOverride?.inputCgstLedgerName || savedMapping.inputCgstLedgerName || 'Input CGST',
    inputSgstLedgerId: mappingOverride?.inputSgstLedgerId || savedMapping.inputSgstLedgerId || '',
    inputSgstLedgerName: mappingOverride?.inputSgstLedgerName || savedMapping.inputSgstLedgerName || 'Input SGST',
    inputCessLedgerId: mappingOverride?.inputCessLedgerId || savedMapping.inputCessLedgerId || '',
    inputCessLedgerName: mappingOverride?.inputCessLedgerName || savedMapping.inputCessLedgerName || 'Input Cess',
  };

  const dateIso = periodToDate(period);
  let voucherInput;
  try {
    voucherInput = buildItcReversalVoucherInput({
      period,
      dateIso,
      ruleCode,
      reversal,
      mapping,
      narration,
      performedBy: ctx.performedBy,
    });
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const posted = postVoucher(ctx.db, voucherInput);
  if (!posted.success || !posted.voucherId) {
    return { ok: false, error: posted.error || 'Could not post ITC reversal journal.' };
  }

  const total = reversal.igstPaise + reversal.cgstPaise + reversal.sgstPaise + reversal.cessPaise;
  ctx.db.prepare(
    `INSERT INTO gst_itc_reversal_runs (id, period, rule_code, total_reversed_paise, igst_reversed_paise, cgst_reversed_paise, sgst_reversed_paise, cess_reversed_paise, journal_voucher_id, created_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `run_${posted.voucherId}`, period, ruleCode, total,
    reversal.igstPaise, reversal.cgstPaise, reversal.sgstPaise, reversal.cessPaise,
    posted.voucherId, new Date().toISOString(), `Posted by ${ctx.performedBy}`
  );

  return { ok: true, journalVoucherId: posted.voucherId, voucherNumber: posted.voucherNumber };
}
