import React, { useState } from 'react';
import { StockEntry, StockItem, Godown } from '../../types';
import type { BatchStock } from '../../../electron/engine/inventory/types';
import { Trash2 } from 'lucide-react';
import { SearchableSelect } from '../common/SearchableSelect';
import { VoucherStockExtraCells } from './VoucherStockExtraCells';
import { StockRowGstCell } from './StockRowGstCell';
import { VoucherStockRowAmounts } from './VoucherStockRowAmounts';
import { VoucherStockRowCells } from './VoucherStockRowCells';
import { useAlterMaster } from '../masters/useAlterMaster';
import { decideStockItemEnterKey, decideStockLastCellKey } from './voucherRowKeys';

interface VoucherStockRowProps {
  idx: number;
  rowCount: number;
  se: StockEntry;
  stockItems: StockItem[];
  godowns: Godown[];
  stockOptions: Array<{ id: string; label: string; subLabel?: string; badge?: string }>;
  isInterState: boolean;
  isInvoiceInclusive: boolean;
  showDiscountColumns?: boolean;
  showExtraColumns?: boolean;
  showTaxBreakupColumns?: boolean;
  availableBatches?: BatchStock[];
  isOutwardVoucher?: boolean;
  isDisplayMode?: boolean;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
  onRemove: (idx: number) => void;
  onAddNextRow: () => void;
  onInlineStockCreate: (idx: number) => void;
  focusCell: (row: number, col: number) => void;
  handleCellKeyDown: (e: React.KeyboardEvent, row: number, col: number) => void;
}

export const VoucherStockRow: React.FC<VoucherStockRowProps> = ({
  idx,
  rowCount,
  se,
  stockItems,
  godowns,
  stockOptions,
  isInterState,
  isInvoiceInclusive,
  showDiscountColumns = false,
  showExtraColumns = false,
  showTaxBreakupColumns = false,
  availableBatches = [],
  isOutwardVoucher = false,
  isDisplayMode = false,
  onUpdate,
  onRemove,
  onAddNextRow,
  onInlineStockCreate,
  focusCell,
  handleCellKeyDown
}) => {
  const { alterStockItem, modal: alterModal } = useAlterMaster();
  const [gstUnlocked, setGstUnlocked] = useState(false);
  const itemMeta = stockItems.find((s) => s.id === se.itemId);
  const hasInbuiltRate = Boolean(itemMeta && (itemMeta.gstRatePercent > 0 || (itemMeta.hsnCode || '').trim().length > 0));
  const isGstLocked = !isDisplayMode && hasInbuiltRate && !gstUnlocked;
  const rowIncl = se.isTaxInclusive ?? isInvoiceInclusive;
  const displayedRatePaise = rowIncl ? (se.inclusiveRatePaise || se.ratePaise || 0) : (se.ratePaise || 0);

  const focusNarration = () => {
    const narrationEl = document.getElementById('voucher-narration-input') as HTMLInputElement | null;
    narrationEl?.scrollIntoView?.({ block: 'nearest' });
    narrationEl?.focus();
    narrationEl?.select();
  };

  const goBack = () => {
    if (!se.itemId && idx > 0) {
      onRemove(idx);
      requestAnimationFrame(() => focusCell(idx - 1, showDiscountColumns ? 4 : 2));
      return;
    }
    if (idx > 0) {
      focusCell(idx - 1, showDiscountColumns ? 4 : 2);
      return;
    }
    (
      document.getElementById('voucher-sales-ledger-select') ||
      document.getElementById('voucher-party-select') ||
      document.getElementById('voucher-ref-input')
    )?.focus();
  };

  const handlePlusQuickAdd = (e: React.KeyboardEvent): boolean => {
    if (!isDisplayMode && Boolean(se.itemId) && (e.key === '+' || e.code === 'NumpadAdd') && !e.ctrlKey && !e.altKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      if (idx < rowCount - 1) focusCell(idx + 1, 0);
      else onAddNextRow();
      return true;
    }
    return false;
  };

  const handleLastCellKeyDown = (e: React.KeyboardEvent, colIdx: number) => {
    if (handlePlusQuickAdd(e)) return;
    const outcome = decideStockLastCellKey({
      key: e.key,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      rowIdx: idx,
      rowCount,
      hasItemId: Boolean(se.itemId),
    });
    if (outcome.type === 'add_row_and_focus_next') {
      e.preventDefault();
      e.stopPropagation();
      onAddNextRow();
      return;
    }
    if (outcome.type === 'focus_next_row') {
      e.preventDefault();
      e.stopPropagation();
      focusCell(idx + 1, 0);
      return;
    }
    if (outcome.type === 'focus_narration') {
      e.preventDefault();
      e.stopPropagation();
      focusNarration();
      return;
    }
    handleCellKeyDown(e, idx, colIdx);
  };

  const gstSelectCell = (
    <StockRowGstCell
      idx={idx}
      se={se}
      itemMeta={itemMeta}
      isGstLocked={isGstLocked}
      setGstUnlocked={setGstUnlocked}
      showExtraColumns={showDiscountColumns}
      onUpdate={onUpdate}
      focusCell={focusCell}
    />
  );

  return (
    <tr className="hover:bg-surface">
      <td className="py-1 px-3 min-w-[180px]">
        <SearchableSelect
          gridId="voucher_stock_grid"
          gridRow={idx}
          gridCol={0}
          openOnFocus={!se.itemId && !isDisplayMode}
          autoHighlightFirst={idx === 0 || Boolean(se.itemId)}
          value={se.itemId}
          options={stockOptions}
          placeholder="Search stock item..."
          onChange={(id) => {
            if (id === se.itemId) return;
            const item = stockItems.find((s) => s.id === id);
            if (item) {
              const stdRate = isOutwardVoucher
                ? (item.standardSellingPricePaise || 0)
                : (item.standardPurchasePricePaise || item.standardSellingPricePaise || 0);
              setGstUnlocked(false);
              const initialQtyMilli = (se.qtyMilli === 0 && (se.amountPaise || 0) > 0) ? 0 : ((se.qtyMilli || 0) > 0 ? (se.qtyMilli ?? 1000) : 1000);
              onUpdate(idx, {
                itemId: item.id,
                itemName: item.name,
                hsnCode: item.hsnCode,
                unitSymbol: item.unitSymbol,
                qty: initialQtyMilli / 1000,
                qtyMilli: initialQtyMilli,
                ratePaise: stdRate,
                inclusiveRatePaise: rowIncl ? stdRate : 0,
                isTaxInclusive: rowIncl,
                gstRatePercent: item.gstRatePercent
              });
            }
          }}
          onEnter={(selectedId) => {
            const hasPickedItem = Boolean(selectedId || se.itemId);
            if (decideStockItemEnterKey(idx, hasPickedItem) === 'remove_and_narration') {
              onRemove(idx);
              focusNarration();
              return;
            }
            focusCell(idx, 1);
          }}
          onEsc={goBack}
          onBackspace={goBack}
          onArrowUpWhenClosed={() => {
            if (idx > 0) {
              if (!se.itemId) onRemove(idx);
              requestAnimationFrame(() => focusCell(idx - 1, 0));
            } else {
              (document.getElementById('voucher-sales-ledger-select') || document.getElementById('voucher-party-select'))?.focus();
            }
          }}
          onAltC={() => onInlineStockCreate(idx)}
          onAlter={alterStockItem}
        />
        {alterModal}
      </td>
      {showExtraColumns && (
        <VoucherStockExtraCells
          idx={idx}
          se={se}
          item={itemMeta}
          godowns={godowns}
          availableBatches={availableBatches}
          isOutwardVoucher={isOutwardVoucher}
          onUpdate={onUpdate}
        />
      )}
      {showTaxBreakupColumns && <td className="py-1 px-2 font-mono text-fg-muted">{se.hsnCode}</td>}
      <VoucherStockRowCells
        idx={idx}
        se={se}
        itemMeta={itemMeta}
        rowIncl={rowIncl}
        displayedRatePaise={displayedRatePaise}
        showDiscountColumns={showDiscountColumns}
        onUpdate={onUpdate}
        handlePlusQuickAdd={handlePlusQuickAdd}
        handleLastCellKeyDown={handleLastCellKeyDown}
        handleCellKeyDown={handleCellKeyDown}
      />
      <VoucherStockRowAmounts
        idx={idx}
        se={se}
        isInterState={isInterState}
        isDisplayMode={isDisplayMode}
        showTaxBreakupColumns={showTaxBreakupColumns}
        gstSelectCell={gstSelectCell}
        onUpdate={onUpdate}
      />
      {!isDisplayMode && (
        <td className="py-1 px-2 text-center">
          <button type="button" tabIndex={-1} onClick={() => onRemove(idx)} className="text-danger hover:text-danger p-0.5 rounded" title="Delete line (Alt+D)">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </td>
      )}
    </tr>
  );
};
