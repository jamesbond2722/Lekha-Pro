/**
 * StockRowGstCell.tsx
 * ---------------------------------------------------------------------------
 * Batch 1 Task 1B: instant inline GST % override.
 *  - Single click on the lock icon OR double-click on the badge unlocks the
 *    cell and immediately focuses the <select>.
 *  - Changing the rate recomputes the line's CGST/SGST/IGST in the SAME
 *    render cycle (caller sets `needsRecalcRef.current = true`).
 *  - No window.confirm(). Slabs come from `src/shared/gstSlabs.ts` only.
 *  - Semantic tokens only. Non-data buttons get tabIndex={-1}.
 * ---------------------------------------------------------------------------
 */
import React, { useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { GST_SLABS, formatGstSlabLabel } from '../../../shared/gstSlabs';
import type { StockEntry } from './voucherTypes';
import type { StockItem } from '../../../types/inventoryTypes';

interface Props {
  idx: number;
  se: StockEntry;
  itemMeta?: StockItem;
  isGstLocked: boolean;
  setGstUnlocked: (v: boolean) => void;
  showExtraColumns?: boolean;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
  focusCell: (row: number, col: number) => void;
}

export const StockRowGstCell: React.FC<Props> = ({
  idx,
  se,
  itemMeta,
  isGstLocked,
  setGstUnlocked,
  showExtraColumns,
  onUpdate,
  focusCell,
}) => {
  const selectRef = useRef<HTMLSelectElement | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);

  const currentRate = se.gstRatePercent ?? itemMeta?.gstRatePercent ?? 0;
  const wasOverridden =
    itemMeta !== undefined && currentRate !== itemMeta.gstRatePercent;

  const unlock = () => {
    setGstUnlocked(true);
    setJustUnlocked(true);
    // Focus synchronously if already rendered, else defer one tick.
    window.setTimeout(() => selectRef.current?.focus(), 0);
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextRate = Number(e.target.value);
    // Recompute all dependent fields in the same update so Dr/Cr preview
    // never shows a stale tax line.
    onUpdate(idx, {
      gstRatePercent: nextRate,
      needsRecalc: true,
    } as Partial<StockEntry>);
    setJustUnlocked(false);
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        tabIndex={-1}
        aria-label={isGstLocked ? 'Unlock GST rate' : 'Lock GST rate'}
        title={isGstLocked ? 'Unlock GST rate' : 'Lock GST rate'}
        onClick={unlock}
        className="p-0.5 text-fg-muted hover:text-accent"
      >
        {isGstLocked ? <Lock size={12} /> : <Unlock size={12} />}
      </button>

      {isGstLocked ? (
        <span
          onDoubleClick={unlock}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              unlock();
            }
          }}
          tabIndex={-1}
          className="px-1 py-0.5 text-xs text-fg bg-surface-muted rounded border border-line"
          title="Double-click to override"
        >
          {formatGstSlabLabel(currentRate)}
        </span>
      ) : (
        <select
          ref={selectRef}
          value={String(currentRate)}
          onChange={handleChange}
          onBlur={() => {
            setJustUnlocked(false);
            setGstUnlocked(false);
          }}
          className="px-1 py-0.5 text-xs text-fg bg-surface border border-line rounded"
        >
          {GST_SLABS.map((slab) => (
            <option key={slab} value={String(slab)}>
              {formatGstSlabLabel(slab)}
            </option>
          ))}
        </select>
      )}

      {(wasOverridden || justUnlocked) && (
        <span className="px-1 py-0.5 text-[10px] text-accent bg-accent/10 rounded">
          Overridden
        </span>
      )}

      {showExtraColumns && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => focusCell(idx, 0)}
          className="p-0.5 text-fg-muted hover:text-accent"
          aria-label="Focus row"
          title="Focus row"
        >
          &rsaquo;
        </button>
      )}
    </div>
  );
};
