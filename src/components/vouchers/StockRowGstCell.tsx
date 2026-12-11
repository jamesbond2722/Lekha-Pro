import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import type { StockEntry, StockItem } from '../../types';
import { GST_SLABS } from '../../shared/gstSlabs';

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
  showExtraColumns = false,
  onUpdate,
  focusCell
}) => {
  const selectRef = useRef<HTMLSelectElement>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);

  useEffect(() => {
    if (!isGstLocked && justUnlocked) {
      selectRef.current?.focus();
      setJustUnlocked(false);
    }
  }, [isGstLocked, justUnlocked]);

  const isOverridden = itemMeta && typeof itemMeta.gstRatePercent === 'number' && se.gstRatePercent !== itemMeta.gstRatePercent;

  return (
    <td className="py-1 px-2 text-center">
      {isGstLocked ? (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            setJustUnlocked(true);
            setGstUnlocked(true);
          }}
          onDoubleClick={() => {
            setJustUnlocked(true);
            setGstUnlocked(true);
          }}
          title={`HSN ${se.hsnCode || itemMeta?.hsnCode || 'N/A'} GST ${se.gstRatePercent}% — click or double-click to change`}
          className="inline-flex items-center gap-1 bg-surface-subtle border border-line rounded px-1.5 py-0.5 font-mono text-fg-secondary text-xs hover:border-accent"
        >
          <Lock className="w-2.5 h-2.5 text-fg-muted" />
          <span>{se.gstRatePercent}%</span>
        </button>
      ) : (
        <div className="inline-flex items-center gap-1">
          <select
            ref={selectRef}
            aria-label="Line GST percentage"
            value={se.gstRatePercent}
            onChange={(e) => {
              const nextPct = Number(e.target.value);
              if (nextPct !== se.gstRatePercent) onUpdate(idx, { gstRatePercent: nextPct });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (document.querySelector(`[data-grid-id="voucher_stock_grid"][data-grid-row="${idx + 1}"][data-grid-col="0"]`)) {
                  focusCell(idx + 1, 0);
                } else {
                  document.getElementById('voucher-add-line-btn')?.click();
                  requestAnimationFrame(() => focusCell(idx + 1, 0));
                }
              } else if (e.key === 'Backspace') {
                e.preventDefault();
                focusCell(idx, showExtraColumns ? 3 : 2);
              }
            }}
            className="bg-app border border-line rounded px-1 py-0.5 font-mono text-accent text-xs focus:outline-none focus:ring-1 focus:ring-accent"
          >
            {!(GST_SLABS as readonly number[]).includes(se.gstRatePercent) && (
              <option value={se.gstRatePercent}>{se.gstRatePercent}%</option>
            )}
            {GST_SLABS.map((slab) => (
              <option key={slab} value={slab}>{slab}%</option>
            ))}
          </select>
          {isOverridden && (
            <span className="text-[9px] px-1 rounded bg-warning/10 text-warning font-semibold" title="Overridden from item HSN rate">
              Ovrd
            </span>
          )}
        </div>
      )}
    </td>
  );
};
