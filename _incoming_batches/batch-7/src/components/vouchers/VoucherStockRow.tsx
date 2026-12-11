/**
 * VoucherStockRow.tsx
 * ---------------------------------------------------------------------------
 * Batch 7 revision. Replaces `(paise/100).toFixed(2)` with `formatPaise`.
 * Behaviour otherwise identical to Batch 1 (nav helpers, GST cell, remove).
 * ---------------------------------------------------------------------------
 */
import React from 'react';
import type { StockEntry } from './voucherTypes';
import type { StockItem } from '../../../types/inventoryTypes';
import { StockRowGstCell } from './StockRowGstCell';
import { QtyInput } from '../common/inputs/QtyInput';
import { MoneyInput } from '../common/inputs/MoneyInput';
import { PercentInput } from '../common/inputs/PercentInput';
import { SearchableSelect } from '../common/SearchableSelect';
import { formatPaise } from '../../../shared/money';
import { resolveEmptyItemEnterAction, resolveRateKeyAction, type NavKey } from './voucherNavHelpers';

export interface VoucherStockRowProps {
  idx: number;
  rowCount: number;
  se: StockEntry;
  items: StockItem[];
  itemMeta?: StockItem;
  isGstLocked: boolean;
  setGstUnlocked: (v: boolean) => void;
  showExtraColumns?: boolean;
  showItemDisc?: boolean;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
  onRemove: (idx: number) => void;
  focusCell: (row: number, col: number) => void;
  onRequestAddRow?: () => void;
  onRequestFocusNextRowItem?: () => void;
  onRequestFocusNarration?: () => void;
  onRequestRemoveBlankAndFocusNarration?: (idx: number) => void;
}

export const VoucherStockRow: React.FC<VoucherStockRowProps> = ({
  idx, rowCount, se, items, itemMeta, isGstLocked, setGstUnlocked,
  showExtraColumns, showItemDisc, onUpdate, onRemove, focusCell,
  onRequestAddRow, onRequestFocusNextRowItem, onRequestFocusNarration,
  onRequestRemoveBlankAndFocusNarration,
}) => {
  const hasItemId = Boolean(se.itemId);
  const handleItemEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    const action = resolveEmptyItemEnterAction({ rowIdx: idx, hasItemId });
    if (action === 'REMOVE_BLANK_ROW_AND_FOCUS_NARRATION') {
      e.preventDefault();
      onRequestRemoveBlankAndFocusNarration?.(idx);
    }
  };
  const handleRateKey = (e: React.KeyboardEvent, key: NavKey) => {
    const action = resolveRateKeyAction({ rowIdx: idx, rowCount, hasItemId, key });
    if (action === 'NOOP') return;
    e.preventDefault();
    if (action === 'ADD_ROW_AND_FOCUS_NEXT_ITEM') onRequestAddRow?.();
    else if (action === 'FOCUS_NEXT_ROW_ITEM') onRequestFocusNextRowItem?.();
    else if (action === 'FOCUS_NARRATION') onRequestFocusNarration?.();
  };
  return (
    <tr className="border-b border-line">
      <td className="px-1 py-0.5 text-fg-muted text-xs w-6">{idx + 1}</td>
      <td className="px-1 py-0.5 min-w-[180px]">
        <SearchableSelect
          id={`stock-item-${idx}`}
          value={se.itemId ?? ''}
          options={items.map((it) => ({ value: it.id, label: it.name }))}
          onChange={(v: string) => onUpdate(idx, { itemId: v })}
          onKeyDown={handleItemEnter}
          placeholder="Select item"
        />
      </td>
      <td className="px-1 py-0.5 w-20">
        <QtyInput value={se.qtyMilli ?? 0} onChange={(v: number) => onUpdate(idx, { qtyMilli: v })} onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') focusCell(idx, 3); }} />
      </td>
      <td className="px-1 py-0.5 w-24">
        <MoneyInput value={se.ratePaise ?? 0} onChange={(v: number) => onUpdate(idx, { ratePaise: v })} onKeyDown={(e: React.KeyboardEvent) => handleRateKey(e, e.key === 'Tab' ? 'Tab' : 'Enter')} />
      </td>
      <td className="px-1 py-0.5 w-28">
        <StockRowGstCell idx={idx} se={se} itemMeta={itemMeta} isGstLocked={isGstLocked} setGstUnlocked={setGstUnlocked} showExtraColumns={showExtraColumns} onUpdate={onUpdate} focusCell={focusCell} />
      </td>
      {showItemDisc && (
        <>
          <td className="px-1 py-0.5 w-16">
            <PercentInput value={se.discountPercent ?? 0} onChange={(v: number) => onUpdate(idx, { discountPercent: v })} />
          </td>
          <td className="px-1 py-0.5 w-20">
            <MoneyInput value={se.discountFlatPaise ?? 0} onChange={(v: number) => onUpdate(idx, { discountFlatPaise: v })} />
          </td>
        </>
      )}
      <td className="px-1 py-0.5 w-24 text-right text-fg tabular-nums">
        {formatPaise(se.amountPaise ?? 0)}
      </td>
      <td className="px-1 py-0.5 w-8">
        <button type="button" tabIndex={-1} aria-label="Remove row" title="Remove row" onClick={() => onRemove(idx)} className="text-fg-muted hover:text-danger">
          &times;
        </button>
      </td>
    </tr>
  );
};