// tests/layout/edge.test.ts : ugly input for every layout function. Nothing may throw or return NaN.
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
import type { OcrPage, Word } from '../../src/core/types.ts';
import { layoutLines, groupIntoLines } from '../../src/layout/lines.ts';
import { segmentPage } from '../../src/layout/zones.ts';
import { findColumnBands } from '../../src/layout/columns.ts';
import { readingOrder } from '../../src/layout/order.ts';
import { estimateSkewDeg, deskewPage, detectRotation, fixRotation, straightenPage, straightenPages } from '../../src/layout/skew.ts';
import { findRepeatedBlocks } from '../../src/layout/repeats.ts';

const page = (words: Word[], width = 595, height = 842): OcrPage => ({ index: 0, width, height, words });
const W = (text: string, x: number, y: number, w = 40, h = 10): Word => ({ text, x, y, w, h });
const ok = (w: Word): boolean => [w.x, w.y, w.w, w.h].every(Number.isFinite);
/** Words that were invalid on input are passed through unchanged (so word indexes stay valid); every other word must stay finite. */
const finite = (out: OcrPage, input: OcrPage = out): boolean => out.words.length === input.words.length && out.words.every((w, i) => !ok(input.words[i]!) || ok(w));

/** Runs every layout function on a page. Returns false if anything throws or yields NaN. */
function runAll(p: OcrPage): void {
  const ll = layoutLines(p);
  expect(Array.isArray(ll.lines)).toBe(true);
  expect(groupIntoLines(p).length).toBe(ll.lines.length);
  const z = segmentPage(p);
  expect(z.page).toBe(p.index);
  if (z.itemTable) expect(findColumnBands(z.lines, z.itemTable.headerStart, { headerEnd: z.itemTable.headerEnd, endRow: z.itemTable.lineEnd }).every((b) => Number.isFinite(b.x1) && Number.isFinite(b.x2))).toBe(true);
  expect(readingOrder(p).words.length).toBeLessThanOrEqual(p.words.length);
  expect(Number.isFinite(estimateSkewDeg(p))).toBe(true);
  expect(finite(deskewPage(p), p)).toBe(true);
  expect(detectRotation(p).rotationDeg).toBeTypeOf('number');
  for (const d of [90, 180, 270]) expect(finite(fixRotation(p, d), p)).toBe(true);
  expect(finite(straightenPage(p).page, p)).toBe(true);
  expect(findRepeatedBlocks([p, { ...p, index: 1 }]).blocks).toBeInstanceOf(Array);
  expect(straightenPages([p]).pages.length).toBe(1);
}

describe('edge cases (all layout functions)', () => {
  test('empty page: no words', () => { runAll(page([])); expect(segmentPage(page([])).itemTable).toBeNull(); expect(layoutLines(page([])).lines).toEqual([]); });
  test('empty page: missing words array and zero size', () => { runAll({ index: 0, width: 0, height: 0, words: [] }); expect(() => layoutLines({ index: 0, width: 10, height: 10 } as unknown as OcrPage)).not.toThrow(); });
  test('one word', () => {
    const p = page([W('Invoice', 50, 50)]);
    runAll(p);
    expect(layoutLines(p).lines.length).toBe(1);
    expect(estimateSkewDeg(p)).toBe(0); expect(deskewPage(p)).toBe(p); expect(detectRotation(p).confidence).toBe(0);
  });
  test('5000 words: every stage under 200 ms', () => {
    const base = generateBill('T7', 1).doc.pages[0]!;
    const words: Word[] = [];
    for (let k = 0; words.length < 5000; k++) for (const w of base.words) words.push({ ...w, y: w.y + (k % 12) * 0.01 });
    const p = page(words.slice(0, 5000));
    for (const [name, f] of [['lines', () => layoutLines(p)], ['zones', () => segmentPage(p)], ['order', () => readingOrder(p)], ['skew', () => estimateSkewDeg(p)], ['rotation', () => detectRotation(p)], ['straighten', () => straightenPage(p)], ['repeats', () => findRepeatedBlocks([p, { ...p, index: 1 }])]] as const) {
      const t0 = performance.now(); f();
      expect(performance.now() - t0, name).toBeLessThan(200);
    }
  });
  test('zero-width words', () => { const words = Array.from({ length: 30 }, (_, i) => W('x' + i, 20 + i * 5, 100 + (i % 3) * 12, 0, 10)); runAll(page(words)); });
  test('zero-height words', () => { runAll(page(Array.from({ length: 30 }, (_, i) => W('a' + i, 20 + i * 5, 100, 20, 0)))); });
  test('identical positions: 200 words on the same spot', () => { const p = page(Array.from({ length: 200 }, (_, i) => W('w' + i, 100, 100))); runAll(p); expect(readingOrder(p).words.length).toBe(200); });
  test('negative coordinates', () => {
    const words = Array.from({ length: 60 }, (_, i) => W('n' + i, -300 + (i % 6) * 60, -200 + Math.floor(i / 6) * 14));
    runAll(page(words)); expect(layoutLines(page(words)).lines.length).toBe(10);
  });
  test('NaN and Infinity words are ignored, not crashed on', () => {
    const p = page([W('Invoice', 50, 50), { text: 'bad', x: NaN, y: 10, w: 5, h: 5 }, { text: 'bad2', x: 10, y: Infinity, w: 5, h: 5 }, W('Total', 50, 300)]);
    runAll(p);
    expect(layoutLines(p).ignored.filter((x) => x.reason === 'invalid').length).toBe(2);
  });
  test('empty and whitespace-only text words', () => { runAll(page([W('', 10, 10), W('   ', 60, 10), W('Total', 120, 10)])); });
  test('very long word and huge page', () => { runAll(page([W('x'.repeat(5000), 10, 10, 90000, 12), W('a', 5, 5)], 1e6, 1e6)); });
  test('unicode and Devanagari/Kannada text', () => { runAll(page([W('चालान', 10, 10), W('ಬಿಲ್', 80, 10), W('１２３', 150, 10), W('Total', 220, 10)])); });
});
