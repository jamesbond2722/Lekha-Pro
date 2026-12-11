// src/fixtures/golden/recipesBad.ts
// The 20 bad cases: documents to refuse or block, and heavy damage the engine must NOT turn into a wrong 'ready'.
import { buildBill } from '../fromSpec.ts';
import * as S from '../specialCases.ts';
import { cloneDoc } from '../noise.ts';
import type { NoiseStep } from '../noise.ts';
import { isMoneyWord } from '../noiseUtil.ts';
import { fromBill } from '../specialCommon.ts';
import type { TemplateId } from '../templates/index.ts';
import type { Recipe } from './recipe.ts';
import { CAUGHT } from './recipe.ts';

const plain = (id: TemplateId) => (s: number) => fromBill(buildBill(id, s), `${id} bill`, []);
const b = (make: Recipe['make'], x: Partial<Recipe> = {}): Recipe => ({ tier: 'bad', make, ...x });
const n = (op: Exclude<NoiseStep, { op: 'skew' | 'rotate' }>['op'], strength: number, more: object = {}): NoiseStep => ({ op, strength, ...more }) as NoiseStep;
const heavy = (make: Recipe['make'], noise: NoiseStep[], x: Partial<Recipe> = {}): Recipe => b(make, { noise, outcome: 'needs_attention', acceptable: CAUGHT, ...x });

/** A stamp (PAID) lands on the grand total and hides it: the word is removed and the stamp word takes its place. */
const hideGrandTotal: NonNullable<Recipe['custom']> = (bld) => {
  const out = cloneDoc(bld.doc), gt = String(bld.truth.invoices[0]?.totals.grandTotal ?? 0);
  let best: { p: number; i: number; y: number } | null = null;
  out.pages.forEach((p, pi) => p.words.forEach((w, i) => { if (isMoneyWord(w.text) && w.text.replace(/\D/g, '').replace(/^0+/, '') === gt && (!best || w.y >= best.y)) best = { p: pi, i, y: w.y }; }));
  if (best) { const bb = best as { p: number; i: number }, w = out.pages[bb.p]!.words[bb.i]!; w.text = 'PAID'; w.conf = 0.4; }
  return out;
};

export const BAD: Recipe[] = [
  b((s) => S.refusedDocument('proforma', s)), b((s) => S.refusedDocument('quotation', s)), b((s) => S.refusedDocument('purchase_order', s)), b((s) => S.refusedDocument('delivery_challan', s)),
  b(S.bankStatement), b(S.sezExport), b(S.foreignCurrency), b(S.lockedPeriod),
  heavy(plain('T2'), [n('handwritingLike', 0.8)], { tags: ['D14'] }),
  heavy(plain('T1'), [n('lowConfidence', 0.8)]),
  heavy(plain('T1'), [], { custom: hideGrandTotal, customDamage: ['stamp hides the grand total'], tags: ['F5'] }),
  heavy(plain('T6'), [n('dropDecimalPoint', 0.6)]),
  heavy(plain('T2'), [n('swapCommaPeriod', 0.8, { swap: { consistent: true } })]),
  heavy(plain('T1'), [n('mergeWords', 0.5)]), heavy(plain('T5'), [n('splitWords', 0.5)]),
  heavy(plain('T3'), [n('dropWords', 0.25, { drop: { numericOnly: true } })]),
  heavy(plain('T1'), [{ op: 'skew', angleDeg: 8 }, n('jitter', 0.5), n('lowConfidence', 0.5)], { tags: ['F3'] }),
  heavy(plain('T2'), [{ op: 'rotate', degrees: 90 }, { op: 'skew', angleDeg: 4 }, n('ocrConfuse', 0.3)]),
  b(S.blankOnly),
  heavy((s) => fromBill(buildBill('T4', s), 'T4 dot-matrix style bill', []), [n('jitter', 0.8), n('lowConfidence', 0.7)], { tags: ['F8'] }),
];
