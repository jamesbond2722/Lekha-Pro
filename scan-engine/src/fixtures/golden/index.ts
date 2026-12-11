// src/fixtures/golden/index.ts
// buildGoldenSet(): the 120 golden cases (60 clean, 40 light, 20 bad). Deterministic: same code gives the same cases.
import { applyNoise } from '../noise.ts';
import type { NoiseStep } from '../noise.ts';
import type { GoldenCase, Outcome, Tier } from './types.ts';
import type { Recipe } from './recipe.ts';
import { NOISY } from './recipe.ts';
import { CLEAN } from './recipesClean.ts';
import { LIGHT } from './recipesLight.ts';
import { BAD } from './recipesBad.ts';

export * from './types.ts';
export const GOLDEN_COUNTS: Record<Tier, number> = { clean: 60, light: 40, bad: 20 };
const OP_TAG: Record<string, string> = { ocrConfuse: 'D5', swapCommaPeriod: 'D6', dropDecimalPoint: 'D7', skew: 'F3', rotate: 'F11', watermark: 'F6', stampOverlay: 'F5', phoneNumbersAndPins: 'D12', lowConfidence: 'F4', mergeWords: 'F4', splitWords: 'F4', handwritingLike: 'D14' };
const describe = (s: NoiseStep): string => (s.op === 'skew' ? `skew ${s.angleDeg} deg` : s.op === 'rotate' ? `rotate ${s.degrees}` : `${s.op} ${s.strength}`);

function build(r: Recipe, index: number, id: string): GoldenCase {
  const seed = 11 + index * 3, b = r.make(seed), steps = r.noise ?? [];
  const doc = r.custom ? r.custom(b, seed) : steps.length ? applyNoise(b.doc, steps, seed) : b.doc;
  const damage = [...steps.map(describe), ...(r.customDamage ?? [])];
  const tags = [...new Set([...b.tags, ...steps.map((s) => OP_TAG[s.op]).filter((t): t is string => !!t), ...(r.tags ?? [])])];
  const outcome: Outcome = r.outcome ?? b.outcome;
  const acceptable = r.acceptable ?? (r.tier === 'light' && outcome === 'ready' ? NOISY : b.acceptable);
  return {
    id, tier: r.tier, tags, title: damage.length ? `${b.title} [${damage.join(' + ')}]` : b.title, doc, truth: b.truth, company: b.company,
    expectedOutcome: outcome, acceptableOutcomes: acceptable.includes(outcome) ? acceptable : [outcome, ...acceptable],
    expectedFlags: [...new Set([...b.flags, ...(r.flags ?? [])])], notPrinted: b.notPrinted, damage,
    ...(b.expectedMatch ? { expectedMatch: b.expectedMatch } : {}), note: r.note ?? b.note,
  };
}

export function buildGoldenSet(): GoldenCase[] {
  const groups: [string, Recipe[]][] = [['C', CLEAN], ['L', LIGHT], ['B', BAD]];
  let idx = 0;
  return groups.flatMap(([p, rs]) => rs.map((r, i) => build(r, idx++, `GOLD-${p}${String(i + 1).padStart(3, '0')}`)));
}
