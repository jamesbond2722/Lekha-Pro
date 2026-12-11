// src/classify/kind.ts
// S4: decides what a page (or a whole document) is, by weighted keyword scores with negative keywords.
// Rules: a title near the top counts fully, a mention in the body counts little. 'Proforma' near the title can never
// give a tax invoice (A5). 'This is not a tax invoice' removes tax invoice. Close scores give 'unknown', never the first guess.
import type { DocKind, OcrPage } from '../core/types.ts';
import { findGrandTotalText, gstinsOnPage, hasAmountInWords, normWords, pageLines, pageMedianHeight } from './pageText.ts';
import type { PageLine } from './pageText.ts';

export interface KindResult { kind: DocKind; confidence: number; evidence: string[]; scores: Partial<Record<DocKind, number>> }

interface Phrase { kind: DocKind; words: string[]; w: number; strict?: boolean; bodyW?: number }
const P = (kind: DocKind, text: string, w: number, strict = false, bodyW = 0): Phrase => ({ kind, words: text.split(' '), w, strict, bodyW });
// strict = the phrase must START the line and the line must be short (these words are often only a reference inside an invoice).
const PHRASES: Phrase[] = [
  P('proforma', 'proforma invoice', 4, false, 0.5), P('proforma', 'pro forma invoice', 4, false, 0.5), P('proforma', 'proforma', 4, false, 0.5),
  P('proforma', 'pro forma', 4, false, 0.5), P('proforma', 'performa invoice', 4, false, 0.5),
  P('quotation', 'quotation', 3.5, true, 0.3), P('quotation', 'estimate', 3.5, true), P('quotation', 'quote', 3.5, true),
  P('purchase_order', 'purchase order', 4, true), P('delivery_challan', 'delivery challan', 3.5, true, 0.3),
  P('delivery_challan', 'challan', 3.5, true), P('delivery_challan', 'delivery note', 3.5, true),
  P('credit_note', 'credit note', 4, false, 0.4), P('credit_note', 'credit memo', 4, false, 0.4), P('debit_note', 'debit note', 4, false, 0.4),
  P('bank_statement', 'statement of account', 3.5, false, 0.3), P('bank_statement', 'bank statement', 3.5, false, 0.3),
  P('bank_statement', 'account statement', 3.5, false, 0.3),
  P('eway_bill', 'e way bill', 4, true), P('eway_bill', 'eway bill', 4, true), P('eway_bill', 'ewaybill', 4, true),
  P('bill_of_supply', 'bill of supply', 4, false, 0.3),
  P('tax_invoice', 'tax invoice', 3.5), P('tax_invoice', 'gst invoice', 3.5), P('tax_invoice', 'retail invoice', 3), P('tax_invoice', 'invoice', 2.8),
  P('expense_receipt', 'cash memo', 2.5), P('expense_receipt', 'cash bill', 2.5), P('expense_receipt', 'cash receipt', 2.5),
  P('expense_receipt', 'retail bill', 2.5), P('expense_receipt', 'receipt', 2.5),
  P('other_page', 'terms and conditions', 3, false), P('other_page', 'terms conditions', 3, false), P('other_page', 'cover page', 3, true),
  P('other_page', 'cover letter', 3, true), P('other_page', 'packing list', 3, true),
];
const BAD_NEXT = new Set(['no', 'number', 'num', 'date', 'ref', 'reference', 'value', 'amount', 'total', 'details', 'detail', 'copy', 'generated', 'id', 'type']);
const BAD_PREV_GENERIC = new Set(['against', 'ref', 'reference', 'e', 'our', 'your', 'vide', 'per', 'see', 'original', 'duplicate']);
const BAD_PREV_STRICT = new Set(['ref', 'against', 'as', 'per', 'our', 'your', 'vide', 're', 'po']);
const NEGATIVE = ['not a tax invoice', 'this is not a tax invoice', 'not valid as a tax invoice', 'not valid as tax invoice', 'not a valid tax invoice',
  'not an invoice', 'this is not an invoice', 'not a gst invoice', 'not a valid invoice', 'not a tax document'];
const BODY_STRONG: [string, DocKind][] = [['this is a proforma', 'proforma'], ['this is a pro forma', 'proforma'], ['is a proforma invoice', 'proforma'],
  ['this is a quotation', 'quotation'], ['this is an estimate', 'quotation'], ['this is a quote', 'quotation']];

interface Hit { kind: DocKind; phrase: string; title: boolean; w: number }
function has(tokens: string[], at: number, ws: string[]): boolean {
  for (let k = 0; k < ws.length; k++) if (tokens[at + k] !== ws[k]) return false;
  return true;
}
function isNum(t: string | undefined): boolean { return t !== undefined && [...t].some((c) => c >= '0' && c <= '9'); }
const ORDER = [...PHRASES].sort((a, b) => b.words.length - a.words.length);

/** "page 1 of 2" printed on the title line must not make the line look long. */
function dropPageOf(t: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    if (t[i] === 'page' && isNum(t[i + 1]) && t[i + 2] === 'of' && isNum(t[i + 3])) { i += 3; continue; }
    out.push(t[i]!);
  }
  return out;
}
function hitsOfLine(line: PageLine, inTop: boolean, big: boolean): Hit[] {
  const toks = dropPageOf(normWords(line.text));
  const used = toks.map(() => false);
  const out: Hit[] = [];
  const titleLine = inTop && (toks.length <= 8 || big);
  for (const ph of ORDER) {
    for (let i = 0; i + ph.words.length <= toks.length; i++) {
      if (!has(toks, i, ph.words) || used.slice(i, i + ph.words.length).some(Boolean)) continue;
      const prev = i > 0 ? toks[i - 1] : undefined;
      const next = toks[i + ph.words.length];
      let title = false;
      if (ph.kind === 'proforma') title = inTop;
      else if (ph.strict) title = titleLine && i === 0 && toks.length <= 6 && !(next && (BAD_NEXT.has(next) || isNum(next))) && !(prev && BAD_PREV_STRICT.has(prev));
      else title = titleLine && !(next && BAD_NEXT.has(next)) && !(prev && BAD_PREV_GENERIC.has(prev) && ph.kind === 'tax_invoice');
          for (let k = 0; k < ph.words.length; k++) used[i + k] = true;
      const w = title ? ph.w : (ph.bodyW ?? 0);
      if (w > 0) out.push({ kind: ph.kind, phrase: ph.words.join(' '), title, w });
      break;
    }
  }
  return out;
}

function bankPattern(lines: PageLine[]): boolean {
  for (const l of lines) {
    const t = new Set(normWords(l.text));
    const dr = t.has('withdrawal') || t.has('withdrawals') || t.has('debit') || t.has('dr');
    const cr = t.has('deposit') || t.has('deposits') || t.has('credit') || t.has('cr');
    if (t.has('date') && t.has('balance') && dr && cr) return true;
  }
  return false;
}
const SIGNALS: string[][] = [['gstin'], ['gst no'], ['hsn'], ['sac'], ['cgst'], ['sgst'], ['igst'], ['invoice no'], ['inv no'], ['bill no'], ['invoice number'], ['grand total'],
  ['net payable'], ['invoice total'], ['amount in words'], ['in words'], ['bill to'], ['billed to'], ['buyer'], ['place of supply'], ['taxable']];
const SIGNAL_GROUPS = [[0, 1], [2, 3], [4, 5, 6], [7, 8, 9, 10], [11, 12, 13], [14, 15], [16, 17, 18], [19], [20]];
function structureScore(lines: PageLine[]): { score: number; n: number } {
  const text = ' ' + lines.map((l) => normWords(l.text).join(' ')).join(' | ') + ' ';
  let n = 0;
  for (const g of SIGNAL_GROUPS) if (g.some((i) => text.includes(' ' + SIGNALS[i]![0] + ' ') || (SIGNALS[i]![0] === 'gstin' && text.includes('gstin')))) n++;
  return { score: n >= 4 ? Math.min(2.7, 0.45 * n) : 0, n };
}
const round2 = (n: number): number => Math.round(n * 100) / 100;

export function classifyPage(page: OcrPage): KindResult {
  const lines = pageLines(page);
  const ev: string[] = [];
  const scores: Partial<Record<DocKind, number>> = {};
  const add = (k: DocKind, w: number): void => { scores[k] = (scores[k] ?? 0) + w; };
  if (lines.length === 0) return { kind: 'other_page', confidence: 1, evidence: ['blank page (no readable words)'], scores };
  const wordCount = lines.reduce((a, l) => a + l.words.length, 0);
  const med = pageMedianHeight(lines);
  const H = page.height > 0 ? page.height : Math.max(...lines.map((l) => l.y)) + 1;
  const bodyHits: Hit[] = [];
  lines.forEach((l, idx) => {
    const inTop = l.y < 0.32 * H || idx < 7;
    const big = med > 0 && l.h >= 1.2 * med && l.y < 0.6 * H;
    for (const h of hitsOfLine(l, inTop, big)) {
      add(h.kind, h.w);
      ev.push(`${h.title ? 'title' : 'body'}: "${h.phrase}" (${h.title ? 'near top' : 'in text'})`);
      if (!h.title) bodyHits.push(h);
    }
  });
  const flat = ' ' + lines.map((l) => normWords(l.text).join(' ')).join(' | ') + ' ';
  for (const [phrase, kind] of BODY_STRONG) if (flat.includes(' ' + phrase + ' ')) { add(kind, 3.5); ev.push(`text says "${phrase}"`); }
  if (bankPattern(lines)) { add('bank_statement', 4); ev.push('column pattern: date, narration, withdrawal, deposit, balance'); }
  const neg = NEGATIVE.find((p) => flat.includes(' ' + p + ' '));
  if (neg) { scores.tax_invoice = 0; ev.push(`negative: "${neg}"`); }
  const proformaNear = (scores.proforma ?? 0) >= 3;
  if (proformaNear) { scores.tax_invoice = 0; scores.bill_of_supply = 0; scores.expense_receipt = 0; ev.push('proforma near the title: cannot be a tax invoice'); }
  const titled = (Object.entries(scores) as [DocKind, number][]).some(([k, v]) => v >= 2 && k !== 'other_page');
  if (!titled && !neg) {
    const s = structureScore(lines);
    if (s.score > 0) { add('tax_invoice', s.score); ev.push(`no title, but ${s.n} invoice signals (GSTIN, HSN, tax, totals...)`); }
  }
  // a bill without any GSTIN or tax word is an expense receipt, not a tax invoice (A6)
  const words = normWords(flat);
  const gst = gstinsOnPage(lines).length > 0 || ['cgst', 'sgst', 'igst', 'hsn', 'gstin', 'gst'].some((t) => words.includes(t));
  const grand = findGrandTotalText(lines) !== null || hasAmountInWords(lines);
  if ((scores.tax_invoice ?? 0) >= 2 && !gst && !neg) {
    scores.expense_receipt = (scores.expense_receipt ?? 0) + (scores.tax_invoice ?? 0) + (page.width > 0 && page.width < 300 ? 0.5 : 0) + (grand ? 0.3 : 0);
    scores.tax_invoice = 0; ev.push('no GSTIN and no tax words: treated as a plain receipt');
  }
  if (wordCount <= 8 && !(Object.entries(scores) as [DocKind, number][]).some(([k, v]) => k !== 'other_page' && v >= 3)) {
    return { kind: 'other_page', confidence: 0.8, evidence: [...ev, `almost empty page (${wordCount} words)`], scores };
  }
  // a proforma / quotation sentence only in the small print: a tax invoice must not be claimed
  const smallPrint = bodyHits.some((h) => h.kind === 'proforma' || h.kind === 'quotation');
  const ranked = (Object.entries(scores) as [DocKind, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const [best, second] = [ranked[0], ranked[1]];
  if (!best || best[1] < 1.8) return { kind: 'unknown', confidence: 0.2, evidence: [...ev, 'no clear title or invoice structure'], scores };
  const margin = best[1] - (second ? second[1] : 0);
  if (margin < 1) return { kind: 'unknown', confidence: 0.3, evidence: [...ev, `close scores: ${best[0]} ${round2(best[1])} vs ${second![0]} ${round2(second![1])}`], scores };
  const invoiceLike = best[0] === 'tax_invoice' || best[0] === 'bill_of_supply' || best[0] === 'expense_receipt';
  if (smallPrint && invoiceLike) return { kind: 'unknown', confidence: 0.3, evidence: [...ev, 'proforma or quotation wording in the small print'], scores };
  return { kind: best[0], confidence: round2(Math.min(0.98, 0.45 + 0.1 * margin + 0.05 * best[1])), evidence: ev, scores };
}

const NON_DOC: DocKind[] = ['other_page', 'unknown'];
/** The kind of a whole document. Blank and 'other' pages are skipped. Two pages with different strong kinds give 'unknown'. */
export function classifyDocument(pages: OcrPage[]): KindResult {
  const results = pages.map((p) => classifyPage(p));
  const real = results.filter((r) => !NON_DOC.includes(r.kind) && r.confidence >= 0.5);
  if (real.length === 0) {
    const first = results.find((r) => r.kind === 'other_page' && r.confidence >= 0.8);
    return results.length > 0 && results.every((r) => r.kind === 'other_page') && first
      ? { kind: 'other_page', confidence: first.confidence, evidence: ['every page is blank or not an invoice page'], scores: {} }
      : { kind: 'unknown', confidence: 0.2, evidence: ['no page has a clear kind'], scores: {} };
  }
  const kinds = [...new Set(real.map((r) => r.kind))];
  if (kinds.length > 1) return { kind: 'unknown', confidence: 0.3, evidence: [`pages disagree: ${kinds.join(', ')}`], scores: {} };
  const top = real.reduce((a, b) => (b.confidence > a.confidence ? b : a));
  const doubtful = results.some((r) => r.kind === 'unknown' && r.evidence.some((e) => e.includes('small print') || e.includes('negative')));
  if (doubtful) return { kind: 'unknown', confidence: 0.3, evidence: [...top.evidence, 'another page is doubtful'], scores: {} };
  return { kind: kinds[0]!, confidence: top.confidence, evidence: top.evidence, scores: top.scores };
}
