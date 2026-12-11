import { describe, expect, test } from 'vitest';
import type { OcrDocument } from '../../src/core/types.ts';
import { generateBill } from '../../src/fixtures/generator.ts';
import { applyNoise } from '../../src/fixtures/noise.ts';
import type { NoiseStep } from '../../src/fixtures/noise.ts';

const OPS: NoiseStep[] = [
  { op: 'ocrConfuse', strength: 0.5 }, { op: 'dropWords', strength: 0.3 }, { op: 'lowConfidence', strength: 0.5 }, { op: 'mergeWords', strength: 0.3 },
  { op: 'splitWords', strength: 0.3 }, { op: 'swapCommaPeriod', strength: 0.5 }, { op: 'dropDecimalPoint', strength: 0.5 }, { op: 'handwritingLike', strength: 0.5 },
  { op: 'jitter', strength: 0.5 }, { op: 'stampOverlay', strength: 0.5 }, { op: 'watermark', strength: 0.5 }, { op: 'phoneNumbersAndPins', strength: 0.5 },
  { op: 'skew', angleDeg: 3 }, { op: 'rotate', degrees: 90 }, { op: 'rotate', degrees: 180 }, { op: 'rotate', degrees: 270 },
];
const key = (s: NoiseStep): string => (s.op === 'skew' ? `skew${s.angleDeg}` : s.op === 'rotate' ? `rotate${s.degrees}` : s.op);
const finite = (d: OcrDocument): boolean => d.pages.every((p) => Number.isFinite(p.width) && p.words.every((w) => [w.x, w.y, w.w, w.h].every(Number.isFinite) && typeof w.text === 'string' && (w.conf === undefined || (w.conf >= 0 && w.conf <= 1))));

describe('noise functions', () => {
  for (const tid of ['T1', 'T4', 'T7'] as const) {
    const g = generateBill(tid, 5), before = JSON.stringify(g.doc), truthBefore = JSON.stringify(g.truth);
    for (const step of OPS) {
      test(`${tid} ${key(step)}: deterministic, finite, input and truth untouched`, () => {
        const a = applyNoise(g.doc, [step], 42), b = applyNoise(g.doc, [step], 42);
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
        expect(finite(a)).toBe(true);
        expect(JSON.stringify(g.doc)).toBe(before);
        expect(JSON.stringify(g.truth)).toBe(truthBefore);
      });
    }
  }
  test('strength 0 leaves the words identical', () => {
    const g = generateBill('T1', 9);
    for (const op of ['ocrConfuse', 'dropWords', 'lowConfidence', 'mergeWords', 'splitWords', 'swapCommaPeriod', 'dropDecimalPoint', 'handwritingLike', 'stampOverlay', 'watermark', 'phoneNumbersAndPins'] as const) {
      const out = applyNoise(g.doc, [{ op, strength: 0 }], 1);
      expect(JSON.stringify(out.pages)).toBe(JSON.stringify(g.doc.pages));
    }
  });
  test('different seeds give different damage', () => {
    const g = generateBill('T2', 3), s: NoiseStep[] = [{ op: 'ocrConfuse', strength: 0.6 }];
    expect(JSON.stringify(applyNoise(g.doc, s, 1))).not.toBe(JSON.stringify(applyNoise(g.doc, s, 2)));
  });
  test('rotate 180 twice gives the same word set', () => {
    const g = generateBill('T1', 4), twice = applyNoise(g.doc, [{ op: 'rotate', degrees: 180 }, { op: 'rotate', degrees: 180 }], 1);
    expect(twice.pages[0]!.words.map((w) => w.text).sort()).toEqual(g.doc.pages[0]!.words.map((w) => w.text).sort());
  });
  test('a step list is applied in order (watermark then jitter keeps every original word)', () => {
    const g = generateBill('T1', 6), out = applyNoise(g.doc, [{ op: 'watermark', strength: 0.5 }, { op: 'jitter', strength: 0.3 }], 7);
    expect(out.pages[0]!.words.length).toBeGreaterThanOrEqual(g.doc.pages[0]!.words.length);
  });
});
