/**
 * gstSlabs.ts
 * ---------------------------------------------------------------------------
 * Single source of truth for the GST rate slabs an accountant may pick from
 * anywhere in the app (Stock Item master, voucher charges, inline GST override
 * badge, statutory managers). NEVER add slab values inline in components.
 *
 * Represented as integer basis-points-per-100 (i.e. percent * 1). We keep the
 * historical `number` shape (0.25 stays 0.25) because `stock_items.gst_rate_percent`
 * and `voucher_gst_lines.rate_bp` are consumed elsewhere as percent * 1.
 * ---------------------------------------------------------------------------
 */

export const GST_SLABS = [0, 0.25, 3, 5, 12, 18, 28, 40] as const;

export type GstSlab = (typeof GST_SLABS)[number];

/** Human label, e.g. 0 -> "0%", 0.25 -> "0.25%", 18 -> "18%". */
export function formatGstSlabLabel(ratePercent: number): string {
  if (!Number.isFinite(ratePercent) || ratePercent < 0) return 'Invalid';
  // Trim trailing zeros: 0.25 -> "0.25", 18.00 -> "18", 5.5 -> "5.5"
  const rounded = Math.round(ratePercent * 100) / 100;
  const str = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return `${str}%`;
}

/** True when the rate is one of the statutory slabs (safe for display pills). */
export function isStatutoryGstSlab(ratePercent: number): boolean {
  return (GST_SLABS as readonly number[]).includes(ratePercent);
}

/**
 * Nearest statutory slab to an arbitrary rate (used when migrating legacy
 * stock items whose `gst_rate_percent` is not one of GST_SLABS). Ties go to
 * the lower slab to avoid over-taxing. Integer-safe.
 */
export function nearestGstSlab(ratePercent: number): GstSlab {
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return 0 as GstSlab;
  let best: GstSlab = GST_SLABS[0];
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const slab of GST_SLABS) {
    const delta = Math.abs(slab - ratePercent);
    if (delta < bestDelta) {
      bestDelta = delta;
      best = slab;
    }
  }
  return best;
}
