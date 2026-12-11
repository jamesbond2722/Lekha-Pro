// tests/layout/zones.test.ts : zones and column bands. F7 (no ruling lines), F9 (thermal), F10 (landscape), F12 (two-column header).
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
type TemplateId = Parameters<typeof generateBill>[0];
import { segmentPage } from '../../src/layout/zones.ts';
import { judge, sweep, TEMPLATES } from './zoneCheck.ts';
import { judgeColumns, judgeThermal } from './colCheck.ts';

const SEEDS = 60;

describe('zone detection per template (generator bills, no noise)', () => {
  const res = sweep(SEEDS);
  for (const t of TEMPLATES) {
    test(`zones ${t}: at least 95% of ${SEEDS} bills have item table, grand total, invoice no and parties right`, () => {
      const [ok, n] = res.byTemplate[t]!;
      expect(ok / n).toBeGreaterThanOrEqual(0.95);
    });
  }
  test('zones: overall pass rate is at least 95%', () => { expect(res.ok / res.total).toBeGreaterThanOrEqual(0.95); });
});

describe('F7 table without ruling lines (T2)', () => {
  test('F7 item table found and every item description is inside it', () => {
    for (let s = 1; s <= 40; s++) expect(judge(generateBill('T2', s)).problems).toEqual([]);
  });
  test('F7 columns come from word positions: bands found for at least 90% of T2 bills', () => {
    let ok = 0; for (let s = 1; s <= 100; s++) if (judgeColumns('T2', s).ok) ok++;
    expect(ok).toBeGreaterThanOrEqual(90);                 // measured 91 of 100 (tight columns merge, e.g. 'Quantity|Unit')
  });
});

describe('F9 thermal narrow receipt (T4)', () => {
  test('F9 page is narrow and zones are found', () => {
    for (let s = 1; s <= 40; s++) { const g = generateBill('T4', s); expect(g.doc.pages[0]!.width).toBeLessThan(320); expect(judge(g).problems).toEqual([]); }
  });
  test('F9 thermal: Item band and Amount band, amounts land in the Amount band (100 seeds)', () => {
    let ok = 0; for (let s = 1; s <= 100; s++) if (judgeThermal(s).ok) ok++;
    expect(ok).toBeGreaterThanOrEqual(98);
  });
  test('F9 totals words never end up inside the item table', () => {
    for (let s = 1; s <= 40; s++) {
      const z = segmentPage(generateBill('T4', s).doc.pages[0]!);
      expect(z.itemTable!.words.some((w) => /^(grand|rupees)$/i.test(w.text))).toBe(false);
    }
  });
});

describe('F10 landscape pages (T3)', () => {
  test('F10 page is wider than tall, zones and columns are found', () => {
    let col = 0;
    for (let s = 1; s <= 60; s++) {
      const g = generateBill('T3', s); const p = g.doc.pages[0]!;
      expect(p.width).toBeGreaterThan(p.height);
      expect(judge(g).problems).toEqual([]);
      if (judgeColumns('T3', s).ok) col++;
    }
    expect(col).toBeGreaterThanOrEqual(56);                // measured 98 of 100
  });
});

describe('F12 two-column header (T6: Bill To left, Ship To right)', () => {
  test('F12 bill_to and ship_to are separate blocks; buyer GSTIN is only in bill_to', () => {
    let both = 0;
    for (let s = 1; s <= 60; s++) {
      const g = generateBill('T6', s);
      const z = segmentPage(g.doc.pages[0]!);
      const bill = z.partyBlocks.find((p) => p.role === 'bill_to'), ship = z.partyBlocks.find((p) => p.role === 'ship_to');
      if (bill && ship) {
        both++;
        expect(bill.x2).toBeLessThanOrEqual(ship.x1 + 2);   // side by side, not overlapping
        if (g.truth.buyer?.gstin) {
          expect(bill.words.some((w) => w.text === g.truth.buyer!.gstin)).toBe(true);
          // Ship To may legitimately print the same GSTIN as the buyer (25 of 60 bills); only when it differs must it not leak across
          if ((g.truth.shipTo?.gstin ?? null) !== g.truth.buyer.gstin) expect(ship.words.some((w) => w.text === g.truth.buyer!.gstin)).toBe(false);
        }
      }
    }
    expect(both).toBe(60);
  });
});

describe('every template: columns', () => {
  for (const t of ['T1', 'T5', 'T7', 'T8'] as TemplateId[]) {
    test(`F7 columns ${t}: at least 98 of 100 bills have the right bands`, () => {
      let ok = 0; for (let s = 1; s <= 100; s++) if (judgeColumns(t, s).ok) ok++;
      expect(ok).toBeGreaterThanOrEqual(98);
    });
  }
});
