import React from 'react';
import type { StockEntry, StockItem } from '../../types';
import { formatPaise, paiseToRupees, rupeesToPaise, parseQty } from '../../utils/formatters';
import { NumericTextInput } from '../common/inputs';
import { evaluateInlineMath } from '../../utils/inlineMathParser';

interface VoucherStockRowCellsProps {
  idx: number;
  se: StockEntry;
  itemMeta?: StockItem;
  rowIncl: boolean;
  displayedRatePaise: number;
  showDiscountColumns: boolean;
  onUpdate: (idx: number, updates: Partial<StockEntry>) => void;
  handlePlusQuickAdd: (e: React.KeyboardEvent) => boolean;
  handleLastCellKeyDown: (e: React.KeyboardEvent, colIdx: number) => void;
  handleCellKeyDown: (e: React.KeyboardEvent, row: number, col: number) => void;
}

export const VoucherStockRowCells: React.FC<VoucherStockRowCellsProps> = ({
  idx, se, itemMeta, rowIncl, displayedRatePaise, showDiscountColumns,
  onUpdate, handlePlusQuickAdd, handleLastCellKeyDown, handleCellKeyDown
}) => {
  return (
    <>
      <td className="py-1 px-2 text-right">
        <NumericTextInput
          maxDecimals={3}
          aria-label="Quantity"
          data-grid-id="voucher_stock_grid"
          data-grid-row={idx}
          data-grid-col={1}
          value={se.qty}
          onKeyDown={(e) => {
            if (handlePlusQuickAdd(e)) return;
            if (e.key === 'Enter') {
              const evalQty = evaluateInlineMath(e.currentTarget.value);
              if (evalQty !== null) {
                const qMilli = Math.round(evalQty * 1000);
                onUpdate(idx, { qty: qMilli / 1000, qtyMilli: qMilli });
              }
            }
            handleCellKeyDown(e, idx, 1);
          }}
          onChange={(e) => {
            try {
              const qMilli = parseQty(e.target.value);
              onUpdate(idx, { qty: qMilli / 1000, qtyMilli: qMilli });
            } catch { /* ignore */ }
          }}
          className="w-16 bg-app border border-line rounded px-1.5 py-0.5 text-right font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent"
        />
      </td>
      <td className="py-1 px-2 text-center font-mono text-fg-muted">
        <div>{se.unitSymbol}</div>
        {itemMeta?.alternateUnitSymbol && itemMeta.alternateUnitConversionFactor && se.qty > 0 && (
          <div className="text-[10px] text-accent">
            ≈ {(se.qty / itemMeta.alternateUnitConversionFactor).toFixed(2)} {itemMeta.alternateUnitSymbol}
          </div>
        )}
        {!itemMeta?.alternateUnitSymbol && itemMeta?.mrpPaise ? (
          <div className="text-[10px] text-fg-muted">MRP {formatPaise(itemMeta.mrpPaise, false)}</div>
        ) : null}
      </td>
      <td className="py-1 px-2 text-right">
        <div className="flex flex-col items-end gap-0.5">
          <NumericTextInput
            maxDecimals={2}
            aria-label={rowIncl ? 'Rate Inclusive of GST' : 'Rate Exclusive of GST'}
            data-grid-id="voucher_stock_grid"
            data-grid-row={idx}
            data-grid-col={2}
            value={paiseToRupees(displayedRatePaise)}
            onKeyDown={(e) => {
              if (handlePlusQuickAdd(e)) return;
              if (e.key === 'Enter') {
                const evalRate = evaluateInlineMath(e.currentTarget.value);
                if (evalRate !== null) {
                  const paise = Math.round(evalRate * 100);
                  onUpdate(idx, rowIncl ? { isTaxInclusive: true, inclusiveRatePaise: paise } : { isTaxInclusive: false, ratePaise: paise });
                }
              }
              if (!showDiscountColumns) {
                handleLastCellKeyDown(e, 2);
                return;
              }
              handleCellKeyDown(e, idx, 2);
            }}
            onChange={(e) => {
              const enteredPaise = rupeesToPaise(e.target.value);
              onUpdate(idx, rowIncl ? { isTaxInclusive: true, inclusiveRatePaise: enteredPaise } : { isTaxInclusive: false, ratePaise: enteredPaise });
            }}
            className={`w-24 bg-app border rounded px-1.5 py-0.5 text-right font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent ${Boolean(se.itemId) && displayedRatePaise === 0 ? 'border-warning bg-[var(--warning-soft)]' : 'border-line'}`}
          />
          {rowIncl && se.gstRatePercent > 0 && (
            <span className="text-[10px] font-mono text-fg-muted">Base: {formatPaise(se.ratePaise, false)}</span>
          )}
        </div>
      </td>
      {showDiscountColumns && (
        <>
          <td className="py-1 px-2 text-right">
            <NumericTextInput
              maxDecimals={2}
              aria-label="Discount percent"
              data-grid-id="voucher_stock_grid"
              data-grid-row={idx}
              data-grid-col={3}
              value={se.discountPercent || 0}
              onKeyDown={(e) => { if (handlePlusQuickAdd(e)) return; handleCellKeyDown(e, idx, 3); }}
              onChange={(e) => onUpdate(idx, { discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)), discountPaise: undefined })}
              className="w-14 bg-app border border-line rounded px-1.5 py-0.5 text-right font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </td>
          <td className="py-1 px-2 text-right">
            <NumericTextInput
              maxDecimals={2}
              aria-label="Discount amount"
              data-grid-id="voucher_stock_grid"
              data-grid-row={idx}
              data-grid-col={4}
              value={paiseToRupees(se.discountPaise || 0)}
              onKeyDown={(e) => handleLastCellKeyDown(e, 4)}
              onChange={(e) => onUpdate(idx, { discountPaise: rupeesToPaise(e.target.value), discountPercent: undefined })}
              className="w-20 bg-app border border-line rounded px-1.5 py-0.5 text-right font-mono text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </td>
        </>
      )}
    </>
  );
};
