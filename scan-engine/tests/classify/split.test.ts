// tests/classify/split.test.ts : A8 to A11, copies, page splitting, 30-page document.
import { describe, test, expect } from 'vitest';
import { splitIntoInvoices } from '../../src/classify/split.ts';
import { detectCopies } from '../../src/classify/copies.ts';
import { classifyPages } from '../../src/classify/index.ts';
import { generateBill } from '../../src/fixtures/generator.ts';
import { TEMPLATE_IDS } from '../../src/fixtures/templates/index.ts';
import type { OcrPage } from '../../src/core/types.ts';
import { findGrandTotalText, pageLines } from '../../src/classify/pageText.ts';
import { mkPage, retitle, withIndex, billPages } from './helpers.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const join = (...ps: OcrPage[][]): OcrPage[] => withIndex(ps.flat());
const changeTotal = (p: OcrPage): OcrPage => {
  const tot = findGrandTotalText(pageLines(p))!;
  return { ...p, words: p.words.map((w) => (w.text.replace(/[,\u20b9]/g, '') === tot ? { ...w, text: '9,99,999.99' } : w)) };
};

describe('A11 one invoice over several pages', () => {
  test('A11 T7 pages are joined into one invoice (10 seeds)', () => {
    for (const s of SEEDS) { const g = generateBill('T7', s); const r = splitIntoInvoices(withIndex(g.doc.pages)); expect(r.segments).toHaveLength(1); expect(r.segments[0]!.pages).toHaveLength(g.pageCount); expect(r.segments[0]!.kind).toBe('tax_invoice'); expect(r.segments[0]!.invoiceNo).toBe(g.truth.invoiceNo); }
  });
  test('a 30-page invoice stays one invoice, and runs fast', () => {
    const pages: OcrPage[] = [];
    for (let i = 0; i < 30; i++) {
      const rows = ['Item Qty Rate Amount', ...[1, 2, 3, 4, 5, 6].map((k) => `${k} Bolt ${k} nos 10.00 ${k * 10}.00`)];
      pages.push(mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, 'ABC TRADERS GSTIN: 29AAPFU0939F1ZV', 'Invoice No : INV/24-25/0456', ...rows, i < 29 ? 'Carried forward 300.00' : 'Grand Total 9,000.00', `Page ${i + 1} of 30`]));
    }
    const t0 = Date.now(); const r = splitIntoInvoices(pages);
    expect(r.segments).toHaveLength(1); expect(r.segments[0]!.pages).toHaveLength(30); expect(Date.now() - t0).toBeLessThan(2000);
  });
  test('a continuation page with rows but no title and no number joins the open invoice', () => {
    const a = mkPage(0, [{ t: 'TAX INVOICE', size: 12, center: true }, 'Invoice No : A-0012', 'GSTIN: 29AAPFU0939F1ZV', 'Item Qty Rate Amount', '1 Bolt 5 10.00 50.00', '2 Nut 5 10.00 50.00', 'Carried forward 100.00']);
    const b = mkPage(1, ['Item Qty Rate Amount', '3 Bolt 5 10.00 50.00', '4 Nut 5 10.00 50.00', 'Grand Total 200.00', 'Amount in Words: Rupees Two Hundred Only']);
    const r = splitIntoInvoices([a, b]); expect(r.segments).toHaveLength(1); expect(r.segments[0]!.pages).toEqual([0, 1]);
  });
});

describe('A10 several invoices in one PDF', () => {
  test('A10 different invoices are split (all templates)', () => {
    for (const t of TEMPLATE_IDS) { if (t === 'T8') continue; const r = splitIntoInvoices(join(billPages(t, 1), billPages(t, 2), billPages(t, 3))); const n = [1, 2, 3].reduce((a, s) => a + billPages(t, s).length, 0); expect(r.segments.length).toBe(3); expect(r.segments.reduce((a, g) => a + g.pages.length, 0)).toBe(n); }
  });
  test('two different invoices with the SAME number from different suppliers stay two invoices, with a warning', () => {
    const mk = (i: number, gstin: string): OcrPage => mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, 'Invoice No : A-1', `GSTIN: ${gstin}`, 'Item Qty Rate Amount', '1 Bolt 5 10.00 50.00', '2 Nut 5 10.00 50.00', 'Grand Total 100.00']);
    const r = splitIntoInvoices([mk(0, '29AAPFU0939F1ZV'), mk(1, '27AAPFU0939F1ZS')]);
    expect(r.segments).toHaveLength(2); expect(r.issues.map((i) => i.code)).toContain('SAME_NUMBER_REPEATED');
  });
  test('an invoice with no title after a finished invoice starts a new invoice', () => {
    const a = billPages('T1', 1); const b = billPages('T1', 2)[0]!; const inv = b.words.find((w) => w.text.toLowerCase() === 'invoice')!;
    const noTitle: OcrPage = { ...b, words: b.words.filter((w) => !(Math.abs(w.y - inv.y) < 2 && w.h === inv.h)) };
    const r = splitIntoInvoices(join(a, [noTitle])); expect(r.segments).toHaveLength(2);
  });
  test('a quotation followed by an invoice: two segments with their own kinds', () => {
    const q = retitle(billPages('T1', 4)[0]!, 'QUOTATION'); const i = billPages('T1', 5)[0]!;
    const r = splitIntoInvoices(withIndex([q, i])); expect(r.segments.map((g) => g.kind)).toEqual(['quotation', 'tax_invoice']);
  });
});

describe('A8 ignored pages', () => {
  test('A8 blank, e-way bill, terms and page-number-only pages are ignored with reasons', () => {
    const inv = billPages('T1', 1)[0]!;
    const eway = retitle(billPages('T1', 2)[0]!, 'E-WAY BILL');
    const terms = mkPage(0, [{ t: 'TERMS AND CONDITIONS', size: 12 }, '1. Goods once sold will not be taken back.', '2. Interest at 18% on overdue bills.', '3. Subject to Pune jurisdiction.', '4. E and OE.']);
    const r = splitIntoInvoices(withIndex([inv, mkPage(0, []), eway, terms, mkPage(0, ['Page 2 of 3'])]));
    expect(r.segments).toHaveLength(1); expect(r.segments[0]!.pages).toEqual([0]);
    expect(r.ignored.map((x) => x.page)).toEqual([1, 2, 3, 4]);
    expect(r.ignored.every((x) => x.reason.length > 3)).toBe(true);
    expect(r.ignored[3]!.reason).toBe('only a page number');
  });
  test('empty document and one-word document', () => { expect(splitIntoInvoices([]).segments).toHaveLength(0); const r = splitIntoInvoices([mkPage(0, ['Hi'])]); expect(r.segments).toHaveLength(0); expect(r.ignored).toHaveLength(1); });
});

describe('A9 copies', () => {
  test('A9 T8 Original + Duplicate + Triplicate is one invoice (10 seeds)', () => {
    for (const s of SEEDS) {
      const g = generateBill('T8', s); const c = detectCopies(withIndex(g.doc.pages));
      expect(c.keptPages).toEqual([0]); expect(c.removed).toHaveLength(2); expect(c.issues).toHaveLength(0);
      const r = classifyPages(withIndex(g.doc.pages)); expect(r.segments).toHaveLength(1); expect(r.ignored).toHaveLength(2);
    }
  });
  test('same number but different total: both kept and COPY_MISMATCH (block)', () => {
    const g = generateBill('T8', 3); const pages = withIndex([g.doc.pages[0]!, changeTotal(g.doc.pages[1]!)]);
    const c = detectCopies(pages); expect(c.keptPages).toEqual([0, 1]); expect(c.issues[0]!.code).toBe('COPY_MISMATCH'); expect(c.issues[0]!.severity).toBe('block');
  });
  test('Customer Copy / Office Copy are removed too', () => {
    const body = (cap: string, i: number): OcrPage => mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, cap, 'Invoice No : 123', 'Item Qty Rate Amount', '1 Bolt 5 10.00 50.00', 'Grand Total 50.00']);
    const c = detectCopies([body('Customer Copy', 0), body('Office Copy', 1)]); expect(c.keptPages).toEqual([0]); expect(c.removed).toHaveLength(1);
  });
  test('two different invoices, each with an Original caption, are not merged', () => {
    const body = (no: string, tot: string, i: number): OcrPage => mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, 'Original for Recipient', `Invoice No : ${no}`, 'Item Qty Rate Amount', `1 Bolt 5 10.00 ${tot}`, `Grand Total ${tot}`]);
    const c = detectCopies([body('1', '50.00', 0), body('2', '70.00', 1)]); expect(c.keptPages).toEqual([0, 1]); expect(c.removed).toHaveLength(0); expect(c.issues).toHaveLength(0);
  });
  test('two invoices each printed twice: 4 pages become 2 invoices', () => {
    const body = (no: string, tot: string, cap: string, i: number): OcrPage => mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, cap, `Invoice No : ${no}`, 'Item Qty Rate Amount', `1 Bolt 5 10.00 ${tot}`, `Grand Total ${tot}`]);
    const r = classifyPages([body('1', '50.00', 'Original for Recipient', 0), body('1', '50.00', 'Duplicate for Transporter', 1), body('2', '70.00', 'Original for Recipient', 2), body('2', '70.00', 'Duplicate for Transporter', 3)]);
    expect(r.segments.map((g) => g.pages)).toEqual([[0], [2]]); expect(r.removedCopies.map((x) => x.page)).toEqual([1, 3]);
  });
  test('no captions at all: nothing removed; empty list; page without words', () => {
    expect(detectCopies([]).keptPages).toEqual([]);
    const a = billPages('T1', 1); expect(detectCopies(withIndex(a)).keptPages).toEqual(a.map((_, i) => i));
    expect(detectCopies([mkPage(0, [])]).keptPages).toEqual([0]);
  });
  test('watermark "DUPLICATE" in big letters is still seen as a caption', () => {
    const base = (i: number): OcrPage => mkPage(i, [{ t: 'TAX INVOICE', size: 12, center: true }, 'Invoice No : 77', 'Item Qty Rate Amount', '1 Bolt 5 10.00 50.00', 'Grand Total 50.00']);
    const wm = mkPage(0, [{ t: 'DUPLICATE COPY', size: 40, x: 100, y: 300 }]).words;
    const c = detectCopies([{ ...base(0), words: [...base(0).words, ...mkPage(0, [{ t: 'Original Copy', size: 8, y: 20 }]).words] }, { ...base(1), words: [...base(1).words, ...wm] }]);
    expect(c.keptPages).toEqual([0]);
  });
});
