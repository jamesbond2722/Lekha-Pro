// src/classify/split.ts
// S4 / A8, A10, A11: which pages belong to one invoice, and which pages are ignored (blank, e-way bill, terms, page-number only).
// Page numbers in and out are POSITIONS in the `pages` array (the adapter must give index = position).
// Run detectCopies() first (it drops Duplicate / Triplicate copies), then splitIntoInvoices().
import type { DocKind, Issue, OcrPage } from '../core/types.ts';
import { classifyPage, classifyDocument } from './kind.ts';
import type { KindResult } from './kind.ts';
import { findGrandTotalText, findInvoiceNo, findPageOf, gstinsOnPage, hasAmountInWords, hasCarriedForward, pageLines } from './pageText.ts';

export interface PageInfo {
  pos: number; kind: DocKind; kindResult: KindResult; hasTitle: boolean; invoiceNo: string | null; supplierGstin: string | null;
  hasTotals: boolean; isFinal: boolean; tableRows: number; pageOf: [number, number] | null; wordCount: number;
}
export interface InvoiceSegment { start: number; end: number; pages: number[]; kind: DocKind; invoiceNo: string | null; confidence: number; evidence: string[] }
export interface SplitResult { segments: InvoiceSegment[]; ignored: { page: number; reason: string }[]; issues: Issue[]; infos: PageInfo[] }

const TITLE_KINDS: DocKind[] = ['tax_invoice', 'bill_of_supply', 'credit_note', 'debit_note', 'proforma', 'quotation', 'purchase_order', 'delivery_challan', 'bank_statement', 'expense_receipt'];

export function analyzePage(page: OcrPage, pos: number): PageInfo {
  const kr = classifyPage(page);
  const lines = pageLines(page);
  const nums = lines.filter((l) => l.words.filter((w) => [...w.text].some((c) => c >= '0' && c <= '9')).length >= 2 && l.words.some((w) => [...w.text].some((c) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')))).length;
  const pageOf = findPageOf(lines);
  const totalsPrinted = findGrandTotalText(lines) !== null || hasAmountInWords(lines);
  const carried = hasCarriedForward(lines);
  const hasTotals = totalsPrinted && !carried;
  const title = kr.evidence.some((e) => e.startsWith('title:')) && TITLE_KINDS.includes(kr.kind);
  return { pos, kind: kr.kind, kindResult: kr, hasTitle: title, invoiceNo: findInvoiceNo(lines), supplierGstin: gstinsOnPage(lines)[0] ?? null,
    hasTotals, isFinal: hasTotals && !(pageOf !== null && pageOf[0] < pageOf[1]), tableRows: nums, pageOf, wordCount: lines.reduce((a, l) => a + l.words.length, 0) };
}

function ignoreReason(i: PageInfo): string | null {
  if (i.wordCount === 0) return 'blank page';
  if (i.kind === 'eway_bill') return 'e-way bill page (not an invoice)';
  if (i.kind === 'other_page') return i.wordCount <= 8 && i.pageOf !== null ? 'only a page number' : i.wordCount <= 8 ? 'almost empty page' : 'terms, cover or other page without invoice content';
  return null;
}

export function splitIntoInvoices(pages: OcrPage[]): SplitResult {
  const infos = pages.map((p, i) => analyzePage(p, i));
  const ignored: { page: number; reason: string }[] = []; const issues: Issue[] = [];
  const open: { pages: number[]; no: string | null; gstin: string | null; final: boolean; kind: DocKind }[] = [];
  for (const info of infos) {
    const why = ignoreReason(info);
    if (why !== null) { ignored.push({ page: info.pos, reason: why }); continue; }
    const cur = open[open.length - 1];
    const sameNo = cur && info.invoiceNo !== null && cur.no !== null && info.invoiceNo === cur.no;
    const diffNo = cur && info.invoiceNo !== null && cur.no !== null && info.invoiceNo !== cur.no;
    const diffSupplier = cur && cur.gstin !== null && info.supplierGstin !== null && cur.gstin !== info.supplierGstin;
    let startNew = !cur;
    if (cur) {
      if (diffNo || diffSupplier) startNew = true;
      else if (info.hasTitle && (cur.final || (info.kind !== cur.kind && TITLE_KINDS.includes(cur.kind) && cur.kind !== 'unknown'))) startNew = true;
      else if (!info.hasTitle && info.invoiceNo === null && cur.final && info.tableRows >= 2) startNew = true;
      else if (sameNo && cur.final && info.hasTitle) startNew = true;
    }
    if (startNew) open.push({ pages: [info.pos], no: info.invoiceNo, gstin: info.supplierGstin, final: info.isFinal, kind: info.kind });
    else {
      cur!.pages.push(info.pos); cur!.final = info.isFinal || (cur!.final && !info.hasTotals && info.tableRows === 0);
      if (cur!.no === null) cur!.no = info.invoiceNo; if (cur!.gstin === null) cur!.gstin = info.supplierGstin;
      if (TITLE_KINDS.includes(info.kind) && (!TITLE_KINDS.includes(cur!.kind) || cur!.kind === 'unknown')) cur!.kind = info.kind;
    }
  }
  const segments: InvoiceSegment[] = open.map((o) => {
    const doc = classifyDocument(o.pages.map((p) => pages[p]!));
    return { start: o.pages[0]!, end: o.pages[o.pages.length - 1]!, pages: o.pages, kind: doc.kind, invoiceNo: o.no, confidence: doc.confidence, evidence: doc.evidence };
  });
  // two different invoices with one number are fine only if the suppliers differ: tell the user when it happens
  for (let a = 0; a < segments.length; a++) for (let b = a + 1; b < segments.length; b++) {
    const x = segments[a]!; const y = segments[b]!;
    if (x.invoiceNo !== null && x.invoiceNo === y.invoiceNo) {
      const gx = infos[x.start]!.supplierGstin; const gy = infos[y.start]!.supplierGstin;
      issues.push({ code: 'SAME_NUMBER_REPEATED', severity: 'warn', field: 'invoiceNo', message: `Invoice number ${x.invoiceNo} appears on two separate invoices${gx && gy && gx !== gy ? ' from different suppliers' : ''} (pages ${x.start + 1} and ${y.start + 1}).` });
    }
  }
  return { segments, ignored, issues, infos };
}
