// src/fixtures/golden/recipe.ts
// A recipe = how one golden case is made: a builder, optional damage, and the outcome that goes with it.
import type { OcrDocument } from '../../core/types.ts';
import type { NoiseStep } from '../noise.ts';
import type { Outcome, SpecialBuild, Tier } from './types.ts';

export interface Recipe {
  tier: Tier;
  /** Builds the clean case from a seed. */
  make: (seed: number) => SpecialBuild;
  /** Damage applied to the clean document, in order. */
  noise?: readonly NoiseStep[];
  /** Replaces the noise step list with custom code (for damage that needs the truth, like hiding the grand total). */
  custom?: (b: SpecialBuild, seed: number) => OcrDocument;
  /** Words added to the damage list when `custom` is used. */
  customDamage?: string[];
  tags?: string[]; flags?: string[]; outcome?: Outcome; acceptable?: Outcome[]; note?: string;
}
export const NOISY: Outcome[] = ['ready', 'needs_attention'];
export const CAUGHT: Outcome[] = ['needs_attention', 'blocked'];
