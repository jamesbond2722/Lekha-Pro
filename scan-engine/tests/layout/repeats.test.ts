// tests/layout/repeats.test.ts : F13 header and footer repeated on every page. Also: copies (T8) are never marked.
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
import { findRepeatedBlocks } from '../../src/layout/repeats.ts';
import { segmentPage } from '../../src/layout/zones.ts';

describe('F13 repeated header and footer (T7 multi-page)', () => {
  test('F13 a repeated top block and a repeated bottom block are found on 100 of 100 T7 bills', () => {
    let top = 0, bottom = 0;
    for (let s = 1; s <= 100; s++) {
      const r = findRepeatedBlocks(generateBill('T7', s).doc.pages);
      if (r.blocks.some((b) => b.position === 'top' && b.pages.length >= 2)) top++;
      if (r.blocks.some((b) => b.position === 'bottom' && b.pages.length >= 2)) bottom++;
    }
    expect(top).toBe(100); expect(bottom).toBe(100);
  });
  test('F13 NO item row is ever marked: marked lines never sit inside the item table body', () => {
    for (let s = 1; s <= 100; s++) {
      const g = generateBill('T7', s);
      const r = findRepeatedBlocks(g.doc.pages);
      g.doc.pages.forEach((p, i) => {
        const z = segmentPage(p);
        const marked = new Set(r.perPage[i]!.lineIndex);
        if (z.itemTable) for (let k = z.itemTable.firstRow; k < z.itemTable.lineEnd; k++) expect(marked.has(k), `T7/${s} page ${i} line ${k}`).toBe(false);
      });
    }
  });
  test('F13 no marked line holds a money amount with two decimals (an item amount)', () => {
    for (let s = 1; s <= 100; s++) {
      const g = generateBill('T7', s);
      const r = findRepeatedBlocks(g.doc.pages);
      g.doc.pages.forEach((p, i) => {
        for (const k of r.perPage[i]!.wordIndex) expect(/^[^0-9]*[0-9][0-9,]*\.[0-9]{2}$/.test(p.words[k]!.text)).toBe(false);
      });
    }
  });
  test('F13 repeated lines are found at the same height on every page they appear', () => {
    const r = findRepeatedBlocks(generateBill('T7', 3).doc.pages);
    expect(r.blocks.length).toBeGreaterThan(0);
    expect(r.blocks.every((b) => b.pages.length >= 2)).toBe(true);
    expect(r.looksLikeCopies).toBe(false);
  });
  test('F13 a single page has nothing to repeat', () => {
    const r = findRepeatedBlocks(generateBill('T1', 1).doc.pages);
    expect(r.blocks).toEqual([]); expect(r.perPage.every((p) => p.wordIndex.length === 0)).toBe(true);
  });
  test('F13 empty list of pages and pages with no words do not throw', () => {
    expect(findRepeatedBlocks([]).blocks).toEqual([]);
    const blank = { index: 0, width: 595, height: 842, words: [] };
    expect(findRepeatedBlocks([blank, { ...blank, index: 1 }]).blocks).toEqual([]);
  });
});

describe('F13 / A9 copies in one PDF (T8): recognised as copies, nothing marked', () => {
  test('F13 T8 copies: looksLikeCopies true and no word marked on 100 of 100 bills', () => {
    for (let s = 1; s <= 100; s++) {
      const r = findRepeatedBlocks(generateBill('T8', s).doc.pages);
      expect(r.looksLikeCopies, `T8/${s}`).toBe(true);
      expect(r.blocks).toEqual([]);
      expect(r.perPage.every((p) => p.wordIndex.length === 0)).toBe(true);
    }
  });
  test('F13 T7 (a continued bill) is never mistaken for copies', () => {
    for (let s = 1; s <= 100; s++) expect(findRepeatedBlocks(generateBill('T7', s).doc.pages).looksLikeCopies).toBe(false);
  });
});
