// Accuracy on generator bills (clean), tilted/rotated/watermarked bills, and damaged GSTINs.
// S2b (noise.ts and the 120-case golden set) was not available: this is the clean generator set only.
import { describe, expect, test } from 'vitest';
import { generateBill, fixtureCompany } from '../../src/fixtures/generator.ts';
import { extractFirstPage } from '../../src/extract/index.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { straightenPage } from '../../src/layout/skew.ts';
import { addWatermark, tiltPage, rotatePage } from '../layout/transforms.ts';
import { sweep, TEMPLATES } from './sweep.ts';
import type { OcrPage } from '../../src/core/types.ts';

const SEEDS = 60;
describe('S5 accuracy on clean generator bills', () => {
  const rows = sweep(SEEDS);
  for (const key of ['no', 'date', 'sg', 'bg'] as const) {
    test(`${key}: at least 97% per template (needs 100% here, nothing to hide)`, () => {
      for (const t of TEMPLATES) {
        const r = rows.filter((x) => x.t === t);
        const ok = r.filter((x) => x[key]).length / r.length;
        expect(ok, t + ' ' + key + ' ' + r.filter((x) => !x[key]).map((x) => x.seed + ':' + x.detail).slice(0, 3).join(' | ')).toBeGreaterThanOrEqual(0.97);
      }
    });
  }
  test('no wrong value has status ok', () => { expect(rows.filter((x) => x.wrongNotOk)).toEqual([]); });
});

function read(page: OcrPage, t: ReturnType<typeof generateBill>) {
  const r = extractFirstPage(page, fixtureCompany(t.truth), undefined, segmentPage(page));
  return { r, no: r.invoiceNo.value === t.truth.invoiceNo, date: r.invoiceDate.value === t.truth.invoiceDate, sg: r.supplier.gstin.value === (t.truth.supplier.gstin ?? null) };
}

describe('S5 on damaged pages', () => {
  test('F6 watermark words do not change the header', () => {
    let bad = 0, n = 0;
    for (const t of TEMPLATES) for (let s = 1; s <= 15; s++) {
      const b = generateBill(t, s); const x = read(addWatermark(b.doc.pages[0]!), b); n++;
      if (!(x.no && x.date && x.sg)) bad++;
    }
    expect(bad / n).toBeLessThanOrEqual(0.05);
  });
  test('F3 tilt of 3 degrees, straightened first', () => {
    let bad = 0, n = 0;
    for (const t of TEMPLATES) for (let s = 1; s <= 15; s++) {
      const b = generateBill(t, s); const x = read(straightenPage(tiltPage(b.doc.pages[0]!, 3)).page, b); n++;
      if (!(x.no && x.date && x.sg)) bad++;
    }
    expect(bad / n).toBeLessThanOrEqual(0.08);
  });
  test('F2 page rotated 90 / 180 / 270, straightened first', () => {
    let bad = 0, n = 0;
    for (const deg of [90, 180, 270] as const) for (const t of ['T1', 'T2', 'T3', 'T6'] as const) for (let s = 1; s <= 8; s++) {
      const b = generateBill(t, s); const x = read(straightenPage(rotatePage(b.doc.pages[0]!, deg)).page, b); n++;
      if (!(x.no && x.date && x.sg)) bad++;
    }
    expect(bad / n).toBeLessThanOrEqual(0.1);
  });
  test('a GSTIN with one changed character is NEVER returned as ok with a wrong value', () => {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let wrongOk = 0, n = 0, caught = 0;
    for (const t of TEMPLATES) for (let s = 1; s <= 12; s++) {
      const b = generateBill(t, s);
      const g = b.truth.supplier.gstin; if (!g) continue;
      const pos = (s * 7 + 3) % 15;
      const swap = chars[(chars.indexOf(g[pos]!) + 1 + (s % 5)) % 36]!;
      const damaged = g.slice(0, pos) + swap + g.slice(pos + 1);
      const page = { ...b.doc.pages[0]!, words: b.doc.pages[0]!.words.map((w) => (w.text.includes(g) ? { ...w, text: w.text.split(g).join(damaged) } : w)) };
      const x = read(page, b); n++;
      if (x.r.supplier.gstin.status === 'ok' && x.r.supplier.gstin.value !== g) wrongOk++;
      if (x.r.supplier.gstin.status !== 'ok' || x.r.supplier.gstin.value === g) caught++;
    }
    expect(n).toBeGreaterThan(50);
    expect(wrongOk).toBe(0);
    expect(caught).toBe(n);
  });
  test('look-alike OCR errors (0 as O, 1 as I) inside a GSTIN are repaired and marked', () => {
    let repaired = 0, n = 0, wrong = 0;
    for (const t of TEMPLATES) for (let s = 1; s <= 20; s++) {
      const b = generateBill(t, s);
      const g = b.truth.supplier.gstin; if (!g) continue;
      const i = g.split('').findIndex((c, k) => (c === '0' || c === '1') && k >= 7 && k < 11);
      if (i < 0) continue;
      const bad = g.slice(0, i) + (g[i] === '0' ? 'O' : 'I') + g.slice(i + 1);
      const page = { ...b.doc.pages[0]!, words: b.doc.pages[0]!.words.map((w) => (w.text.includes(g) ? { ...w, text: w.text.split(g).join(bad) } : w)) };
      const x = read(page, b); n++;
      if (x.r.supplier.gstin.status === 'repaired' && x.r.supplier.gstin.value === g) repaired++;
      if (x.r.supplier.gstin.value !== null && x.r.supplier.gstin.value !== g) wrong++;
    }
    expect(n).toBeGreaterThan(20); expect(wrong).toBe(0); expect(repaired).toBe(n);
  });
  test('blank, one-word and huge pages do not crash', () => {
    const company = fixtureCompany(generateBill('T1', 1).truth);
    const run = (p: OcrPage) => extractFirstPage(p, company, undefined, segmentPage(p));
    expect(run({ index: 0, width: 595, height: 842, words: [] }).invoiceNo.status).toBe('missing');
    expect(run({ index: 0, width: 595, height: 842, words: [{ text: 'Invoice', x: 1, y: 1, w: 30, h: 8 }] }).invoiceNo.status).toBe('missing');
    const words = Array.from({ length: 5000 }, (_, i) => ({ text: 'w' + i, x: (i % 50) * 11, y: Math.floor(i / 50) * 9, w: 10, h: 8 }));
    const t0 = Date.now(); run({ index: 0, width: 595, height: 842, words }); expect(Date.now() - t0).toBeLessThan(1500);
  });
});
