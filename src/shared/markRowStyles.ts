import type { MarkColorSlot } from '../components/ui/DataTable';

/**
 * Shared 4-colour Space-to-Mark row highlight styles across all LekhaPro reports.
 * Uses semantic theme tokens only (no hard-coded hex or Tailwind palette shades).
 */
export const UNIVERSAL_MARK_ROW_STYLES: Record<MarkColorSlot, string> = {
  1: 'border-l-[3px] border-l-mark-1 bg-mark-1-soft font-semibold text-fg',
  2: 'border-l-[3px] border-l-mark-2 bg-mark-2-soft font-semibold text-fg',
  3: 'border-l-[3px] border-l-mark-3 bg-mark-3-soft font-semibold text-fg',
  4: 'border-l-[3px] border-l-mark-4 bg-mark-4-soft font-semibold text-fg'
};
