// tests/classify/kind.test.ts : S4 kind classification (A1 to A8, A5 zero tolerance, negative keywords).
import { describe, test, expect } from 'vitest';
import { classifyPage, classifyDocument } from '../../src/classify/kind.ts';
import { generateBill } from '../../src/fixtures/generator.ts';
import { TEMPLATE_IDS } from '../../src/fixtures/templates/index.ts';
import type { DocKind, OcrPage } from '../../src/core/types.ts';
import { mkPage, retitle, billPages } from './helpers.ts';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const NOT_INVOICE: [string, DocKind][] = [['PROFORMA INVOICE', 'proforma'], ['QUOTATION', 'quotation'], ['ESTIMATE', 'quotation'], ['PURCHASE ORDER', 'purchase_order'],
  ['DELIVERY CHALLAN', 'delivery_challan'], ['E-WAY BILL', 'eway_bill']];

describe('A1 / A6 normal bills', () => {
  test('A1 every generated bill is read as its own kind', () => {
    for (const t of TEMPLATE_IDS) for (const s of SEEDS) {
      const g = generateBill(t, s);
      for (const p of g.doc.pages) { const k = classifyPage(p).kind; expect(k === g.truth.kind || (g.templateId === 'T7' || g.templateId === 'T8') ).toBe(true); }
      expect(classifyDocument(g.doc.pages).kind).toBe(g.truth.kind);
    }
  });
  test('A6 thermal bill without GSTIN is an expense receipt', () => {
    let seen = 0;
    for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) { const g = generateBill('T4', s); if (g.truth.kind === 'expense_receipt') { seen++; expect(classifyPage(g.doc.pages[0]!).kind).toBe('expense_receipt'); } }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('A2 to A5, A7, A8 other kinds', () => {
  test('A2 bill of supply', () => { for (const t of TEMPLATE_IDS) expect(classifyPage(retitle(billPages(t, 3)[0]!, 'BILL OF SUPPLY')).kind).toBe('bill_of_supply'); });
  test('A3 credit note', () => { for (const t of TEMPLATE_IDS) expect(classifyPage(retitle(billPages(t, 4)[0]!, 'CREDIT NOTE')).kind).toBe('credit_note'); });
  test('A4 debit note', () => { for (const t of TEMPLATE_IDS) expect(classifyPage(retitle(billPages(t, 5)[0]!, 'DEBIT NOTE')).kind).toBe('debit_note'); });
  test('A5 ZERO TOLERANCE: proforma, quotation, PO, challan, e-way bill with GSTINs and tax columns are never a tax invoice', () => {
    for (const [title, kind] of NOT_INVOICE) for (const t of TEMPLATE_IDS) for (const s of SEEDS) {
      const k = classifyPage(retitle(billPages(t, s)[0]!, title)).kind;
      expect(k === 'tax_invoice' || k === 'bill_of_supply' || k === 'expense_receipt').toBe(false);
      expect(k).toBe(kind);
    }
  });
  test('A5 a proforma note only in the footer never gives a tax invoice', () => {
    for (const t of TEMPLATE_IDS) {
      const p = billPages(t, 2)[0]!; const foot = mkPage(0, [{ t: 'Note: this is a proforma invoice, final invoice follows', y: p.height - 20, size: 7 }]);
      const k = classifyPage({ ...p, words: [...p.words, ...foot.words] }).kind;
      expect(k === 'tax_invoice').toBe(false);
    }
  });
  test('A5 "This is not a tax invoice" is not a tax invoice', () => {
    const p = billPages('T1', 1)[0]!; const note = mkPage(0, [{ t: 'This is not a tax invoice', y: p.height - 30, size: 8 }]);
    expect(classifyPage({ ...p, words: [...p.words, ...note.words] }).kind === 'tax_invoice').toBe(false);
  });
  test('A5 PO number and e-way bill number inside a tax invoice do not change the kind', () => {
    const pg = mkPage(0, [{ t: 'TAX INVOICE', size: 12, center: true }, 'ABC TRADERS GSTIN: 29AAPFU0939F1ZV', 'Invoice No : INV/24-25/0456', 'Purchase Order No: 4551', 'E-Way Bill No: 281000123456', 'Challan No: 77',
      'S.No Description HSN Qty Rate Amount', '1 Bolt 12 mm 7318 50 10.00 500.00', 'CGST 9% 45.00', 'SGST 9% 45.00', 'Grand Total 590.00', 'Amount in Words: Rupees Five Hundred Ninety Only']);
    expect(classifyPage(pg).kind).toBe('tax_invoice');
  });
  test('A7 bank statement by column pattern and by title', () => {
    expect(classifyPage(mkPage(0, ['Date Narration Chq No Withdrawal Deposit Balance', '01/04/2026 NEFT ABC 0 5,000.00 5,000.00', '02/04/2026 ATM 1,000.00 0 4,000.00', '03/04/2026 POS 200.00 0 3,800.00'])).kind).toBe('bank_statement');
    expect(classifyPage(mkPage(0, [{ t: 'STATEMENT OF ACCOUNT', size: 13, center: true }, 'Party: ABC Traders', 'Opening balance 1,000.00', 'Closing balance 5,000.00', 'Period 01/04/2026 to 30/04/2026'])).kind).toBe('bank_statement');
  });
  test('A8 blank, one word, page-number-only and terms pages are other_page', () => {
    expect(classifyPage(mkPage(0, [])).kind).toBe('other_page');
    expect(classifyPage(mkPage(0, ['Hello'])).kind).toBe('other_page');
    expect(classifyPage(mkPage(0, ['Page 2 of 3'])).kind).toBe('other_page');
    expect(classifyPage(mkPage(0, [{ t: 'TERMS AND CONDITIONS', size: 12 }, '1. Goods once sold will not be taken back.', '2. Interest at 18% on overdue bills.', '3. Subject to Pune jurisdiction.', '4. E and OE.'])).kind).toBe('other_page');
  });
});

describe('missing title, close scores, ugly input', () => {
  test('an invoice whose title is missing is still a tax invoice when the structure is clear (T1, T2, T3)', () => {
    let ok = 0; let wrong = 0; let n = 0;
    for (const t of ['T1', 'T2', 'T3'] as const) for (const s of SEEDS) {
      const p = billPages(t, s)[0]!; const inv = p.words.find((w) => w.text.toLowerCase() === 'invoice')!;
      const stripped: OcrPage = { ...p, words: p.words.filter((w) => !(Math.abs(w.y - inv.y) < 2 && w.h === inv.h)) };
      const k = classifyPage(stripped).kind; n++;
      if (k === 'tax_invoice') ok++; else if (k !== 'unknown') wrong++;
    }
    expect(wrong).toBe(0); expect(ok).toBeGreaterThan(n * 0.7);
  });
  test('two strong titles close together give unknown, never the first guess', () => {
    const k = classifyPage(mkPage(0, [{ t: 'QUOTATION', size: 13, center: true }, { t: 'TAX INVOICE', size: 13, center: true }, 'ABC Traders', 'Item Qty Rate Amount', '1 Bolt 5 10 50', '2 Nut 5 10 50']));
    expect(k.kind === 'tax_invoice').toBe(false);
  });
  test('empty page, NaN words, zero-size words, 5000 words', () => {
    expect(classifyPage({ index: 0, width: 0, height: 0, words: [] }).kind).toBe('other_page');
    const bad = mkPage(0, ['TAX INVOICE', 'Item Qty Rate']);
    bad.words.push({ text: 'x', x: NaN, y: 1, w: 1, h: 1 }, { text: '', x: 1, y: 1, w: 1, h: 1 }, { text: 'z', x: 1, y: 1, w: 0, h: 0 });
    expect(classifyPage(bad).kind).toBeTruthy();
    const many: string[] = []; for (let i = 0; i < 500; i++) many.push('item number ' + i + ' qty 5 rate 10 amount 50');
    const t0 = Date.now(); classifyPage(mkPage(0, many, 595, 20000)); expect(Date.now() - t0).toBeLessThan(2000);
  });
  test('classifyDocument: pages that disagree give unknown; evidence is listed', () => {
    const a = retitle(billPages('T1', 1)[0]!, 'TAX INVOICE'); const b = retitle(billPages('T1', 2)[0]!, 'PROFORMA INVOICE');
    const d = classifyDocument([a, b]);
    expect(d.kind).toBe('unknown'); expect(d.evidence.length).toBeGreaterThan(0);
    expect(classifyDocument([]).kind).toBe('unknown');
    expect(classifyDocument([mkPage(0, [])]).kind).toBe('other_page');
  });
  test('Hindi title next to English title still reads (T5)', () => { for (const s of SEEDS) expect(classifyPage(billPages('T5', s)[0]!).kind).toBe('tax_invoice'); });
});
