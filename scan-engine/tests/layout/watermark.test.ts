// tests/layout/watermark.test.ts : F6 big diagonal watermark ('ORIGINAL') is ignored.
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
type TemplateId = Parameters<typeof generateBill>[0];
import { findWatermarkWords, layoutLines } from '../../src/layout/lines.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { addWatermark } from './transforms.ts';

const SINGLE: TemplateId[] = ['T1', 'T2', 'T3', 'T5', 'T6', 'T7', 'T8'];

describe('F6 watermark', () => {
  test('F6 all watermark words are found and no real word is flagged (7 templates x 30 seeds)', () => {
    for (const t of SINGLE) for (let s = 1; s <= 30; s++) {
      const p0 = generateBill(t, s).doc.pages[0]!, p = addWatermark(p0);
      const flagged = findWatermarkWords(p.words);
      const added = p.words.map((_, i) => i).filter((i) => i >= p0.words.length);
      expect(flagged.sort((a, b) => a - b), `${t}/${s}`).toEqual(added);
    }
  });
  test('F6 lines and zones are the same with and without the watermark', () => {
    for (const t of SINGLE) for (let s = 1; s <= 30; s++) {
      const p0 = generateBill(t, s).doc.pages[0]!, p = addWatermark(p0);
      expect(layoutLines(p).lines.map((L) => L.text), `${t}/${s}`).toEqual(layoutLines(p0).lines.map((L) => L.text));
      const a = segmentPage(p0), b = segmentPage(p);
      expect(b.itemTable?.words.length).toBe(a.itemTable?.words.length);
      expect(b.totalsBlock?.words.length).toBe(a.totalsBlock?.words.length);
    }
  });
  test('F6 the ignored words are reported as reason "watermark"', () => {
    const p = addWatermark(generateBill('T1', 1).doc.pages[0]!);
    const ig = layoutLines(p).ignored.filter((x) => x.reason === 'watermark');
    expect(ig.length).toBe(3);
  });
  test('F6 a real word ORIGINAL in normal size (e.g. "Original for Recipient") is kept', () => {
    for (let s = 1; s <= 20; s++) {
      const p = generateBill('T8', s).doc.pages[0]!;
      expect(findWatermarkWords(p.words)).toEqual([]);
      expect(layoutLines(p).lines.some((L) => /original/i.test(L.text))).toBe(true);
    }
  });
  test('F6 turning dropWatermark off keeps the words', () => {
    const p = addWatermark(generateBill('T1', 2).doc.pages[0]!);
    expect(layoutLines(p, { dropWatermark: false }).ignored.filter((x) => x.reason === 'watermark')).toEqual([]);
  });
});
