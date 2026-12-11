// src/fixtures/golden/recipesLight.ts
// The 40 light-damage cases: damage that a good engine should read through. A 'ready' answer is fine only when every money field is right.
import { buildBill } from '../fromSpec.ts';
import * as S from '../specialCases.ts';
import { asScan } from '../docOps.ts';
import { findBill, fromBill } from '../specialCommon.ts';
import type { NoiseStep } from '../noise.ts';
import type { TemplateId } from '../templates/index.ts';
import type { Recipe } from './recipe.ts';
import { NOISY } from './recipe.ts';

const plain = (id: TemplateId) => (s: number) => fromBill(buildBill(id, s), `${id} bill`, []);
const l = (make: Recipe['make'], noise: NoiseStep[], x: Partial<Recipe> = {}): Recipe => ({ tier: 'light', make, noise, ...x });
const n = (op: Exclude<NoiseStep, { op: 'skew' | 'rotate' }>['op'], strength: number, more: object = {}): NoiseStep => ({ op, strength, ...more }) as NoiseStep;
const sk = (angleDeg: number): NoiseStep => ({ op: 'skew', angleDeg });
const rot = (degrees: 90 | 180 | 270): NoiseStep => ({ op: 'rotate', degrees });
const caught = { outcome: 'needs_attention' as const, acceptable: ['needs_attention' as const] };

export const LIGHT: Recipe[] = [
  l(plain('T1'), [n('ocrConfuse', 0.15)]), l(plain('T2'), [n('ocrConfuse', 0.15)]), l(plain('T5'), [n('ocrConfuse', 0.15)]),
  l(plain('T1'), [n('swapCommaPeriod', 0.15)]), l(plain('T3'), [n('swapCommaPeriod', 0.15)]),
  l(plain('T2'), [n('dropDecimalPoint', 0.1)]), l(plain('T6'), [n('dropDecimalPoint', 0.1)]),
  l(plain('T1'), [sk(2)]), l(plain('T2'), [sk(4)]), l(plain('T6'), [sk(8)]), l(plain('T3'), [sk(-3)]),
  l(plain('T1'), [rot(90)]), l(plain('T2'), [rot(180)]), l(plain('T6'), [rot(270)]),
  l(plain('T1'), [n('watermark', 0.4)]), l(plain('T2'), [n('watermark', 0.4)]), l(plain('T3'), [n('watermark', 0.4)]),
  l(plain('T1'), [n('stampOverlay', 0.3)]),
  l(plain('T2'), [n('stampOverlay', 0.3, { stamp: { dropCovered: true } })], caught),
  l(plain('T1'), [n('phoneNumbersAndPins', 0.4)]), l(plain('T6'), [n('phoneNumbersAndPins', 0.4)]), l(plain('T5'), [n('phoneNumbersAndPins', 0.4)]),
  l(plain('T2'), [n('jitter', 0.3)]), l(plain('T1'), [n('jitter', 0.3)]),
  l(plain('T1'), [n('lowConfidence', 0.3)]), l(plain('T2'), [n('mergeWords', 0.1)]), l(plain('T6'), [n('splitWords', 0.1)]),
  l(plain('T4'), [n('jitter', 0.4), n('lowConfidence', 0.4)], { tags: ['F8'] }),
  l(S.invoiceWithBlank, []), l(S.outsideYear, []),
  l((s) => { const g = buildBill('T1', s); return fromBill(g, 'T1 clean scan', ['F2'], { doc: asScan(g.doc, s) }); }, [sk(1)]),
  l(plain('T2'), [n('watermark', 0.3), n('jitter', 0.2)]), l(plain('T1'), [n('phoneNumbersAndPins', 0.3), sk(2)]), l(plain('T6'), [n('ocrConfuse', 0.1), n('watermark', 0.3)]),
  l(plain('T1'), [n('dropWords', 0.05, { drop: { numericOnly: true } })], caught),
  l(plain('T2'), [n('handwritingLike', 0.2)], { tags: ['D14'] }),
  l((s) => { const g = findBill('T4', () => true, s); return fromBill(g, 'T4 thermal bill', []); }, [rot(180), n('jitter', 0.3)]),
  l(plain('T7'), [sk(2)]), l(plain('T8'), [sk(2)]), l(plain('T3'), [n('lowConfidence', 0.3)]),
].map((r) => ({ acceptable: NOISY, ...r }));
