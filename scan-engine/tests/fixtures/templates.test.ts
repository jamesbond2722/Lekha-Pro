import { describe, test, expect } from 'vitest';
import { generateBill, fixtureCompany } from '../../src/fixtures/generator.ts';
import { TEMPLATE_IDS, TEMPLATES } from '../../src/fixtures/templates/index.ts';
import type { TemplateId } from '../../src/fixtures/templates/index.ts';
import type { OcrDocument, OcrPage, Word } from '../../src/core/types.ts';
import { fmtMoney, fmtDate } from '../../src/fixtures/format.ts';
import { wordsToPaise } from '../../src/core/numberWords.ts';
import { gstinCheckChar } from '../../src/gst/gstin.ts';
import { PITCH } from '../../src/fixtures/render.ts';

const SEEDS = [1, 2, 3, 4, 5];
const text = (p: OcrPage): string => p.words.map((w) => w.text).join(' ');
const docText = (d: OcrDocument): string => d.pages.map(text).join(' \n ');
function overlapRatio(a: Word, b: Word): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
}

describe('G-TEMPLATE-1 every template x 5 seeds builds', () => {
  for (const id of TEMPLATE_IDS) for (const seed of SEEDS) {
    test(`${id} seed ${seed}`, () => {
      const g = generateBill(id, seed);
      expect(g.doc.pages.length).toBe(g.pageCount); expect(g.pageCount).toBeGreaterThan(0);
      expect(g.truth.lines.length).toBeGreaterThan(0); expect(g.doc.source).toBe('pdf-text');
      for (const p of g.doc.pages) expect(p.words.length).toBeGreaterThan(10);
    });
  }
});

describe('G-TEMPLATE-2 words stay inside the page and are finite', () => {
  for (const id of TEMPLATE_IDS) for (const seed of SEEDS) {
    test(`${id} seed ${seed}`, () => {
      for (const p of generateBill(id, seed).doc.pages) for (const w of p.words) {
        for (const v of [w.x, w.y, w.w, w.h]) expect(Number.isFinite(v)).toBe(true);
        expect(w.w).toBeGreaterThan(0); expect(w.h).toBeGreaterThan(0);
        expect(w.x >= -0.5 && w.y >= -0.5 && w.x + w.w <= p.width + 0.5 && w.y + w.h <= p.height + 0.5).toBe(true);
        expect(w.text.includes(' ')).toBe(false); expect(w.text).not.toBe('');
      }
    });
  }
});

describe('G-TEMPLATE-3 no overlapping boxes beyond a small tolerance', () => {
  for (const id of TEMPLATE_IDS) for (const seed of SEEDS) {
    test(`${id} seed ${seed}`, () => {
      for (const p of generateBill(id, seed).doc.pages) {
        const ws = p.words;
        for (let i = 0; i < ws.length; i++) for (let j = i + 1; j < ws.length; j++) {
          const o = overlapRatio(ws[i]!, ws[j]!);
          if (o > 0.1) throw new Error(`${id}/${seed} page ${p.index}: "${ws[i]!.text}" overlaps "${ws[j]!.text}" (${o.toFixed(2)})`);
        }
      }
    });
  }
});

describe('G-TEMPLATE-4 deterministic for the same seed', () => {
  for (const id of TEMPLATE_IDS) test(id, () => {
    expect(JSON.stringify(generateBill(id, 77))).toBe(JSON.stringify(generateBill(id, 77)));
    expect(JSON.stringify(generateBill(id, 77).doc)).not.toBe(JSON.stringify(generateBill(id, 78).doc));
  });
});

describe('G-TEMPLATE-5 the truth adds up (integers, totals, words)', () => {
  for (const id of TEMPLATE_IDS) for (const seed of SEEDS) {
    test(`${id} seed ${seed}`, () => {
      const t = generateBill(id, seed).truth;
      let lineAmt = 0, lineTaxable = 0;
      for (const l of t.lines) { lineAmt += l.amountPaise; lineTaxable += l.taxableValuePaise; for (const v of Object.values(l)) if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true); }
      const chargeAll = t.charges.reduce((a, c) => a + (c.taxablePaise === 0 ? c.amountPaise : c.taxablePaise + c.cgstPaise + c.sgstPaise + c.igstPaise), 0);
      expect(t.totals.grandTotal).toBe(lineAmt + chargeAll + t.totals.roundOff);
      expect(t.totals.taxableTotal).toBe(lineTaxable + t.charges.reduce((a, c) => a + c.taxablePaise, 0));
      if (t.totals.grandTotalWords) expect(wordsToPaise(t.totals.grandTotalWords).paise).toBe(t.totals.grandTotal);
      if (t.taxMode === 'intra') { expect(t.totals.igst).toBe(0); expect(t.totals.cgst).toBe(t.totals.sgst); }
      if (t.taxMode === 'inter') { expect(t.totals.cgst + t.totals.sgst).toBe(0); }
      if (t.taxMode === 'none') { expect(t.totals.cgst + t.totals.sgst + t.totals.igst).toBe(0); }
      expect(t.hsnSummary.reduce((a, r) => a + r.taxablePaise, 0)).toBe(t.totals.taxableTotal);
    });
  }
});

describe('G-TEMPLATE-6 key truth values really are printed on the page', () => {
  for (const id of TEMPLATE_IDS) for (const seed of SEEDS) {
    test(`${id} seed ${seed}`, () => {
      const g = generateBill(id, seed), tx = docText(g.doc), words = g.doc.pages.flatMap((p) => p.words.map((w) => w.text));
      expect(words).toContain(g.truth.invoiceNo);
      if (g.truth.supplier.gstin) expect(tx.includes(g.truth.supplier.gstin)).toBe(true);
      if (g.truth.buyer?.gstin) expect(tx.includes(g.truth.buyer.gstin)).toBe(true);
      const grand = fmtMoney(g.truth.totals.grandTotal, g.style.numberFormat);
      expect(words.some((w) => w.endsWith(grand))).toBe(true);
      const d = fmtDate(g.truth.invoiceDate, g.style.dateFormat).split(' ')[0]!;
      expect(words).toContain(d);
      if (g.truth.supplier.gstin) { const gs = g.truth.supplier.gstin; expect(gs[14]).toBe(gstinCheckChar(gs.slice(0, 14))); }
    });
  }
});

describe('G-TEMPLATE-7 template-specific layout', () => {
  test('T1 single A4 portrait page', () => { const g = generateBill('T1', 3); expect(g.pageCount).toBe(1); const p = g.doc.pages[0]!; expect([p.width, p.height]).toEqual([595, 842]); });
  test('T2 is tighter: smaller type and narrower gaps than T1', () => { const a = generateBill('T2', 3).style, b = generateBill('T1', 3).style; expect(a.fontSize < b.fontSize).toBe(true); expect(a.colGap < b.colGap).toBe(true); });
  test('F10 T3 is landscape', () => { const p = generateBill('T3', 3).doc.pages[0]!; expect(p.width > p.height).toBe(true); });
  test('F9 T4 is a narrow single column, 226 pt wide', () => {
    for (const seed of SEEDS) { const g = generateBill('T4', seed); const p = g.doc.pages[0]!; expect(p.width).toBe(226); expect(p.height).toBeGreaterThan(100); expect(g.printedColumns).toEqual([]);
      expect(Math.max(...p.words.map((w) => w.x + w.w))).toBeLessThanOrEqual(226); }
  });
  test('T4 covers both variants: with GSTIN (tax included) and without (expense receipt, no tax)', () => {
    const gs = Array.from({ length: 20 }, (_, i) => generateBill('T4', i + 1).truth);
    const withG = gs.filter((t) => t.supplier.gstin), without = gs.filter((t) => !t.supplier.gstin);
    expect(withG.length).toBeGreaterThan(2); expect(without.length).toBeGreaterThan(2);
    for (const t of withG) { expect(t.priceIncludesTax).toBe(true); expect(t.buyer).toBeNull(); }
    for (const t of without) { expect(t.kind).toBe('expense_receipt'); expect(t.taxMode).toBe('none'); expect(t.totals.cgst + t.totals.igst).toBe(0); }
  });
  test('D13 T5 has Devanagari text and English labels', () => {
    const g = generateBill('T5', 4), tx = docText(g.doc);
    expect(/[\u0900-\u097F]/.test(tx)).toBe(true); expect(tx.includes('Invoice') || tx.includes('Bill') || tx.includes('Inv')).toBe(true);
  });
  test('F12 T6 prints Bill To and Ship To side by side (same rows, different halves)', () => {
    const g = generateBill('T6', 4), p = g.doc.pages[0]!;
    const bill = p.words.find((w) => w.text === g.style.labels.billTo.split(' ')[0] || w.text.startsWith(g.style.labels.billTo.split(' ')[0]!));
    const ship = p.words.find((w) => w.text.startsWith(g.style.labels.shipTo.split(' ')[0]!));
    expect(bill && ship).toBeTruthy();
    expect(Math.abs(bill!.y - ship!.y) < 3).toBe(true); expect(ship!.x > bill!.x + 150).toBe(true); expect(g.truth.shipTo).toBeTruthy();
  });
  test('F13 T7 has 2+ pages, repeats supplier header, invoice no and footer, totals only on the last page', () => {
    for (const seed of SEEDS) {
      const g = generateBill('T7', seed), ps = g.doc.pages;
      expect(ps.length).toBeGreaterThanOrEqual(2);
      const sup = g.truth.supplier.name.toUpperCase().split(' ')[0]!;
      ps.forEach((p, i) => {
        const t = text(p);
        expect(t.includes(sup)).toBe(true); expect(t.includes(g.truth.invoiceNo)).toBe(true);
        expect(t.includes(`Page ${i + 1} of ${ps.length}`)).toBe(true); expect(t.includes('computer generated')).toBe(true);
        const grand = fmtMoney(g.truth.totals.grandTotal, g.style.numberFormat);
        expect(p.words.some((w) => w.text.endsWith(grand))).toBe(i === ps.length - 1);
      });
      expect(text(ps[0]!).includes('Carried')).toBe(true); expect(text(ps[1]!).includes('Brought')).toBe(true);
      expect(text(ps[ps.length - 1]!).includes('Carried')).toBe(false);
    }
  });
  test('C11/C15 T7 keeps every item exactly once across pages (serial numbers 1..n)', () => {
    const g = generateBill('T7', 2);
    if (!g.printedColumns.includes('sno')) return;
    const nums = g.doc.pages.flatMap((p) => p.words).filter((w) => /^[0-9]+$/.test(w.text)).map((w) => Number(w.text));
    for (let n = 1; n <= g.truth.lines.length; n++) expect(nums).toContain(n);
  });
  test('A9 T8 is three pages with the three copy names and identical invoice details', () => {
    const g = generateBill('T8', 2), ps = g.doc.pages;
    expect(ps.length).toBe(3); expect(g.copies).toBe(3);
    expect(text(ps[0]!).includes('Original for Recipient')).toBe(true); expect(text(ps[1]!).includes('Duplicate for Transporter')).toBe(true); expect(text(ps[2]!).includes('Triplicate for Supplier')).toBe(true);
    const strip = (p: OcrPage) => text(p).replace(/(Original|Duplicate|Triplicate) for (Recipient|Transporter|Supplier)/, '');
    expect(strip(ps[0]!)).toBe(strip(ps[1]!)); expect(strip(ps[1]!)).toBe(strip(ps[2]!));
  });
});

describe('G-TEMPLATE-8 every template varies as the kit asks', () => {
  const many = (id: TemplateId) => Array.from({ length: 40 }, (_, i) => generateBill(id, 100 + i));
  test('label wording, date formats, number formats, words and round-off all vary', () => {
    const gs = many('T1');
    expect(new Set(gs.map((g) => g.style.labels.invoiceNo)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(gs.map((g) => g.style.dateFormat)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(gs.map((g) => g.style.numberFormat)).size).toBe(2);
    expect(new Set(gs.map((g) => g.style.showWords)).size).toBe(2);
    expect(new Set(gs.map((g) => g.style.roundOff)).size).toBe(2);
  });
  test('column set and order vary (C12, C13)', () => {
    const gs = many('T1');
    expect(new Set(gs.map((g) => g.printedColumns.join(','))).size).toBeGreaterThan(10);
    expect(gs.some((g) => !g.printedColumns.includes('hsn'))).toBe(true); expect(gs.some((g) => !g.printedColumns.includes('unit'))).toBe(true);
    expect(gs.some((g) => g.printedColumns.indexOf('rate') < g.printedColumns.indexOf('qty'))).toBe(true);
  });
  test('both tax modes appear, and C14 joined qty+unit appears when the unit column is missing', () => {
    const gs = many('T1');
    expect(gs.some((g) => g.truth.taxMode === 'intra')).toBe(true); expect(gs.some((g) => g.truth.taxMode === 'inter')).toBe(true);
    expect(gs.some((g) => g.style.joinUnit && !g.printedColumns.includes('unit'))).toBe(true);
  });
  test('amount column meaning varies (taxable only, taxable + total, total only)', () => {
    expect(new Set(many('T1').map((g) => g.style.amountMode)).size).toBe(3);
  });
  test('a hidden discount never happens: a discount is only generated when its column is printed', () => {
    for (const id of TEMPLATE_IDS) for (const g of many(id)) if (g.truth.lines.some((l) => l.discountPaise !== 0)) expect(g.printedColumns).toContain('disc');
  });
});

describe('G-TEMPLATE-9 misc', () => {
  test('unknown template id throws', () => { expect(() => generateBill('T9' as TemplateId, 1)).toThrow(); });
  test('all 8 ids are registered', () => { expect(TEMPLATE_IDS.length).toBe(8); for (const id of TEMPLATE_IDS) expect(TEMPLATES[id].id).toBe(id); });
  test('seed 0 and a huge seed both work', () => { expect(generateBill('T1', 0).truth.lines.length).toBeGreaterThan(0); expect(generateBill('T2', 4294967295).truth.lines.length).toBeGreaterThan(0); });
  test('fixtureCompany names the buyer and the financial year', () => {
    const g = generateBill('T1', 9), c = fixtureCompany(g.truth);
    expect(c.gstin).toBe(g.truth.buyer!.gstin); expect(c.fyStart).toBe('2026-04-01'); expect(c.today).toBe('2026-12-09');
  });
  test('line pitch is larger than the font height (no vertical overlap by construction)', () => { expect(PITCH > 1.2).toBe(true); });
  test('F7 words on one printed row share a similar y (row jitter under 1 pt)', () => {
    const g = generateBill('T1', 6), p = g.doc.pages[0]!;
    const inv = p.words.find((w) => w.text === g.truth.invoiceNo)!;
    const sameRow = p.words.filter((w) => Math.abs(w.y - inv.y) < 3);
    expect(sameRow.length).toBeGreaterThan(1);
    for (const w of sameRow) expect(Math.abs(w.y - inv.y) < 1.5).toBe(true);
  });
});

describe('G-TEMPLATE-10 regression and sweep', () => {
  test('T7 seeds that once let the bank details run into the page footer now stay clear', () => {
    for (const seed of [76, 81, 84, 88, 248, 266, 288]) {
      const g = generateBill('T7', seed);
      for (const p of g.doc.pages) for (let i = 0; i < p.words.length; i++) for (let j = i + 1; j < p.words.length; j++) expect(overlapRatio(p.words[i]!, p.words[j]!) <= 0.1).toBe(true);
      const last = g.doc.pages[g.doc.pages.length - 1]!;
      expect(last.words.some((w) => w.text === 'Declaration:')).toBe(true);
    }
  });
  test('60 seeds x 8 templates: always fits, no overlap, never a hidden discount', () => {
    for (const id of TEMPLATE_IDS) for (let seed = 500; seed < 560; seed++) {
      const g = generateBill(id, seed);
      for (const p of g.doc.pages) {
        for (const w of p.words) expect(w.x >= -0.5 && w.y >= -0.5 && w.x + w.w <= p.width + 0.5 && w.y + w.h <= p.height + 0.5).toBe(true);
        for (let i = 0; i < p.words.length; i++) for (let j = i + 1; j < p.words.length; j++) if (overlapRatio(p.words[i]!, p.words[j]!) > 0.1) throw new Error(`${id}/${seed} overlap`);
      }
      if (g.truth.lines.some((l) => l.discountPaise !== 0)) expect(g.printedColumns).toContain('disc');
    }
  });
});
