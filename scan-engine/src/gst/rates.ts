import type { Bp } from '../core/types';

// Standard Indian GST slabs in basis points (18% = 1800)
const STANDARD_SLABS_BP = new Set<number>([0, 25, 100, 150, 300, 500, 600, 750, 1200, 1800, 2800, 4000]);

export function isKnownRate(rateBp: Bp, _isoDate?: string): boolean {
  return STANDARD_SLABS_BP.has(rateBp);
}
