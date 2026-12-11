// tests/layout/skew.test.ts : F3 (tilted photo) and F11 (page rotated 90 / 180 / 270).
import { describe, expect, test } from 'vitest';
import { generateBill } from '../../src/fixtures/generator.ts';
type TemplateId = Parameters<typeof generateBill>[0];
import { estimateSkewDeg, deskewPage, detectRotation, fixRotation, straightenPage, straightenPages } from '../../src/layout/skew.ts';
import { tiltPage, rotatePage } from './transforms.ts';

const TPL: TemplateId[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8'];
const SEEDS = 25;
const pagesOf = (t: TemplateId, s: number) => generateBill(t, s).doc.pages;

describe('F3 tilted page', () => {
  for (const a of [2, 4, 8, -3]) {
    test(`F3 tilt ${a} deg is estimated within 0.6 deg (all templates, ${SEEDS} seeds)`, () => {
      let bad = 0, n = 0;
      for (const t of TPL) for (let s = 1; s <= SEEDS; s++) for (const p of pagesOf(t, s)) {
        n++;
        if (Math.abs(estimateSkewDeg(tiltPage(p, a)) - a) > 0.6) bad++;
      }
      expect(bad / n).toBeLessThanOrEqual(0.01);
    });
  }
  test('F3 deskew brings a tilted page back close to straight', () => {
    for (const t of ['T1', 'T2', 'T6'] as TemplateId[]) for (let s = 1; s <= 10; s++) {
      const p = pagesOf(t, s)[0]!;
      const back = deskewPage(tiltPage(p, 4));
      expect(Math.abs(estimateSkewDeg(back))).toBeLessThan(0.5);
      const moved = back.words.map((w, i) => Math.hypot(w.x - p.words[i]!.x, w.y - p.words[i]!.y));
      expect(Math.max(...moved)).toBeLessThan(6);          // words end up near where they started (points)
    }
  });
  test('F3 a straight page is returned untouched (same object, skew 0)', () => {
    for (const t of TPL) for (let s = 1; s <= SEEDS; s++) for (const p of pagesOf(t, s)) {
      expect(estimateSkewDeg(p)).toBe(0);
      expect(deskewPage(p)).toBe(p);
    }
  });
  test('F3 tiny angle given by the caller (0.1) moves nothing', () => {
    const p = pagesOf('T1', 1)[0]!;
    expect(deskewPage(p, 0.1)).toBe(p);
  });
  test('F3 word count and text never change when deskewing', () => {
    const p = tiltPage(pagesOf('T3', 2)[0]!, 6);
    const d = deskewPage(p);
    expect(d.words.map((w) => w.text)).toEqual(p.words.map((w) => w.text));
    expect(d.words.every((w) => Number.isFinite(w.x) && Number.isFinite(w.y))).toBe(true);
  });
});

describe('F11 rotated page', () => {
  test('F11 rotation is never WRONG: a page is either right or undecided (confidence 0)', () => {
    let wrong = 0, unknown = 0, n = 0;
    for (const t of TPL) for (let s = 1; s <= SEEDS; s++) for (const p of pagesOf(t, s)) for (const r of [0, 90, 180, 270] as const) {
      const d = detectRotation(r === 0 ? p : rotatePage(p, r));
      n++;
      if (d.confidence === 0) unknown++; else if (d.rotationDeg !== r) wrong++;
    }
    expect(wrong).toBe(0);
    expect(unknown / n).toBeLessThan(0.04);               // measured 80 of 4,540 over 100 seeds
  });
  for (const r of [90, 180, 270] as const) {
    test(`F11 rotation ${r} is found and fixed (single-page templates T1 T3 T6)`, () => {
      for (const t of ['T1', 'T3', 'T6'] as TemplateId[]) for (let s = 1; s <= 15; s++) {
        const p = pagesOf(t, s)[0]!;
        const turned = rotatePage(p, r);
        const d = detectRotation(turned);
        expect(d.rotationDeg).toBe(r);
        const fixed = fixRotation(turned, d.rotationDeg);
        expect(fixed.width).toBe(p.width); expect(fixed.height).toBe(p.height);
        fixed.words.forEach((w, i) => { expect(Math.abs(w.x - p.words[i]!.x)).toBeLessThan(0.02); expect(Math.abs(w.y - p.words[i]!.y)).toBeLessThan(0.02); });
      }
    });
  }
  test('F11 page 1 of a multi-page bill (no totals yet) is still decided, by the document', () => {
    let wrong = 0, undecided = 0;
    for (let s = 1; s <= 40; s++) for (const r of [90, 180, 270] as const) {
      const out = straightenPages(pagesOf('T7', s).map((p) => rotatePage(p, r)));
      if (out.rotationDeg.some((x) => x !== r && x !== 0)) wrong++;
      else if (out.rotationDeg.some((x) => x !== r)) undecided++;
    }
    expect(wrong).toBe(0);
    expect(undecided).toBeLessThanOrEqual(3);
  });
  test('F11 straightenPage handles rotation plus tilt together', () => {
    const p = pagesOf('T1', 3)[0]!;
    const r = straightenPage(tiltPage(rotatePage(p, 180), 3));
    expect(r.rotationDeg).toBe(180);
    expect(Math.abs(r.skewDeg)).toBeLessThan(4);
  });
  test('F11 fixRotation 0 returns the same page; rotating 4 times by 90 returns the start', () => {
    const p = pagesOf('T2', 1)[0]!;
    expect(fixRotation(p, 0)).toBe(p);
    let q = p;
    for (let i = 0; i < 4; i++) q = rotatePage(q, 90);
    q.words.forEach((w, i) => expect(Math.abs(w.x - p.words[i]!.x)).toBeLessThan(0.05));
  });
});
