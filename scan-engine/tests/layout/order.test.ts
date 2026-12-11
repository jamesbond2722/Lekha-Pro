// tests/layout/order.test.ts : reading order. F12 (two-column blocks are read one column after the other), F9 (thermal stays top to bottom).
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
import { readingOrder } from '../../src/layout/order.ts';
import { layoutLines } from '../../src/layout/lines.ts';
import { segmentPage } from '../../src/layout/zones.ts';

describe('F12 two-column blocks (T6)', () => {
  test('F12 no word is lost or doubled, on 100 of 100 bills', () => {
    for (let s = 1; s <= 100; s++) {
      const p = generateBill('T6', s).doc.pages[0]!;
      const ro = readingOrder(p);
      expect(ro.words.length).toBe(p.words.length);
      expect(new Set(ro.words).size).toBe(p.words.length);
    }
  });
  test('F12 a two-column band is found and the left side is read completely before the right side', () => {
    for (let s = 1; s <= 300; s++) {
      const g = generateBill('T6', s);
      const p = g.doc.pages[0]!;
      const ro = readingOrder(p);
      expect(ro.twoColumn.length).toBeGreaterThan(0);
      const z = segmentPage(p);
      const bill = z.partyBlocks.find((b) => b.role === 'bill_to'), ship = z.partyBlocks.find((b) => b.role === 'ship_to');
      if (!bill || !ship) continue;
      const pos = new Map(ro.words.map((w, i) => [w, i] as const));
      const lastBill = Math.max(...bill.words.map((w) => pos.get(w) ?? -1)), firstShip = Math.min(...ship.words.map((w) => pos.get(w) ?? 1e9));
      expect(lastBill, `T6/${s}`).toBeLessThan(firstShip);
    }
  });
});

describe('regression bills found by the 300-seed sweep', () => {
  test('T5/220: a wrapped item row with many numbers is not a two-column block', () => {
    const p = generateBill('T5', 220).doc.pages[0]!, t = segmentPage(p).itemTable!;
    for (const b of readingOrder(p).twoColumn) expect(b.lineEnd <= t.firstRow || b.lineStart >= t.lineEnd).toBe(true);
  });
  test('T6/106: the Bill To / Ship To label line starts the party band, Bill To is read first', () => {
    const p = generateBill('T6', 106).doc.pages[0]!, z = segmentPage(p), ro = readingOrder(p);
    const pos = new Map(ro.words.map((w, i) => [w, i] as const));
    const bill = z.partyBlocks.find((b) => b.role === 'bill_to')!, ship = z.partyBlocks.find((b) => b.role === 'ship_to')!;
    expect(Math.max(...bill.words.map((w) => pos.get(w)!))).toBeLessThan(Math.min(...ship.words.map((w) => pos.get(w)!)));
  });
});

describe('F9 thermal single column (T4)', () => {
  test('F9 thermal order is exactly the line order: no two-column band, nothing moved', () => {
    for (let s = 1; s <= 100; s++) {
      const p = generateBill('T4', s).doc.pages[0]!;
      const ro = readingOrder(p);
      expect(ro.twoColumn).toEqual([]);
      const plain = layoutLines(p).lines.flatMap((L) => L.words);
      expect(ro.words).toEqual(plain);
    }
  });
});

describe('reading order on other layouts', () => {
  test('F10 landscape and F7 no-rules pages keep every word', () => {
    for (const t of ['T2', 'T3', 'T5', 'T7'] as const) for (let s = 1; s <= 20; s++) {
      const p = generateBill(t, s).doc.pages[0]!;
      expect(readingOrder(p).words.length).toBe(p.words.length);
    }
  });
  test('item table rows (numbers on the right) are never split into two columns', () => {
    for (const tpl of ['T1', 'T2', 'T3', 'T5', 'T6', 'T7', 'T8'] as const) for (let s = 1; s <= 300; s++) {
      const p = generateBill(tpl, s).doc.pages[0]!;
      const z = segmentPage(p); const ro = readingOrder(p);
      const t = z.itemTable!;
      for (const b of ro.twoColumn) expect(b.lineEnd <= t.firstRow || b.lineStart >= t.lineEnd, `${tpl}/${s}`).toBe(true);
    }
  });
});
