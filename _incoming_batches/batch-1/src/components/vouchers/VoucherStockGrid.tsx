/**
 * VoucherStockGrid.tsx
 * ---------------------------------------------------------------------------
 * Batch 1 Task 1A: grid-level orchestration of row navigation.
 * Delegates focus decisions to `voucherNavHelpers.ts` via VoucherStockRow.
 * Owns the focus-ref map so we can move focus without a full re-render.
 * ---------------------------------------------------------------------------
 */
import React, { useCallback, useRef } from 'react';
import type { StockEntry } from './voucherTypes';
import type { StockItem } from '../../../types/inventoryTypes';
import { VoucherStockRow } from './VoucherStockRow';

export interface VoucherStockGridProps {
  entries: StockEntry[];
  items: StockItem[];
  gstLocked: boolean;
  setGstUnlocked: (v: boolean) => void;
  showExtraColumns?: boolean;
  showItemDisc?: boolean;
  onChange: (next: StockEntry[]) => void;
  onFocusNarration?: () => void;
  addRow?: () => void;
  removeRow?: (idx: number) => void;
}

export const VoucherStockGrid: React.FC<VoucherStockGridProps> = ({
  entries,
  items,
  gstLocked,
  setGstUnlocked,
  showExtraColumns,
  showItemDisc,
  onChange,
  onFocusNarration,
  addRow,
  removeRow,
}) => {
  // Row refs keyed by index for direct DOM focus without re-render.
  const rowRefs = useRef<Array<HTMLTableRowElement | null>>([]);

  const updateRow = useCallback(
    (idx: number, updates: Partial<StockEntry>) => {
      const next = entries.slice();
      next[idx] = { ...next[idx], ...updates };
      onChange(next);
    },
    [entries, onChange],
  );

  const focusItemCell = useCallback((row: number) => {
    const tr = rowRefs.current[row];
    if (!tr) return;
    const firstInput = tr.querySelector<HTMLElement>('input, select, button');
    firstInput?.focus();
  }, []);

  const handleAddRowAndFocus = useCallback(() => {
    addRow?.();
    // Defer focus one tick so React commits the new row first.
    const nextIdx = entries.length;
    window.setTimeout(() => focusItemCell(nextIdx), 0);
  }, [addRow, entries.length, focusItemCell]);

  const handleFocusNextRowItem = useCallback(
    (idx: number) => focusItemCell(idx + 1),
    [focusItemCell],
  );

  const handleRemoveBlankAndFocusNarration = useCallback(
    (idx: number) => {
      if (idx > 0 && !entries[idx]?.itemId) {
        removeRow?.(idx);
        window.setTimeout(() => onFocusNarration?.(), 0);
      }
    },
    [entries, removeRow, onFocusNarration],
  );

  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 z-10 bg-surface">
        <tr className="border-b border-line text-fg-muted text-xs">
          <th className="px-1 py-1 text-left w-6">#</th>
          <th className="px-1 py-1 text-left">Item</th>
          <th className="px-1 py-1 text-left w-20">Qty</th>
          <th className="px-1 py-1 text-left w-24">Rate</th>
          <th className="px-1 py-1 text-left w-28">GST</th>
          {showItemDisc && (
            <>
              <th className="px-1 py-1 text-left w-16">Disc %</th>
              <th className="px-1 py-1 text-left w-20">Disc â‚¹</th>
            </>
          )}
          <th className="px-1 py-1 text-right w-24">Amount</th>
          <th className="px-1 py-1 w-8" aria-label="Remove"></th>
        </tr>
      </thead>
      <tbody>
        {entries.map((se, idx) => (
          <VoucherStockRow
            key={se.rowKey ?? idx}
            idx={idx}
            rowCount={entries.length}
            se={se}
            items={items}
            itemMeta={items.find((it) => it.id === se.itemId)}
            isGstLocked={gstLocked}
            setGstUnlocked={setGstUnlocked}
            showExtraColumns={showExtraColumns}
            showItemDisc={showItemDisc}
            onUpdate={updateRow}
            onRemove={(i) => removeRow?.(i)}
            focusCell={(row, col) => {
              if (col === 0) focusItemCell(row);
            }}
            onRequestAddRow={handleAddRowAndFocus}
            onRequestFocusNextRowItem={() => handleFocusNextRowItem(entries.length - 1)}
            onRequestFocusNarration={onFocusNarration}
            onRequestRemoveBlankAndFocusNarration={handleRemoveBlankAndFocusNarration}
          />
        ))}
      </tbody>
    </table>
  );
};
