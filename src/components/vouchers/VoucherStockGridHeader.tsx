import React from 'react';
import { Columns3, Plus } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

interface VoucherStockGridHeaderProps {
  itemCount: number;
  totalTradeDiscountPaise: number;
  showExtraColumns: boolean;
  onToggleExtraColumns: () => void;
  showTaxBreakupColumns: boolean;
  onToggleTaxBreakup: () => void;
  isDisplayMode: boolean;
  onAddBlankRow: () => void;
}

/**
 * Extracted from VoucherStockGrid.tsx (F8.1) to keep VoucherStockGrid strictly
 * < 300 lines. Trade discount columns (Disc % and Disc ₹) are now always visible
 * by default so accountants never hunt for a hidden toggle (DC1).
 */
export const VoucherStockGridHeader: React.FC<VoucherStockGridHeaderProps> = ({
  itemCount,
  totalTradeDiscountPaise,
  showExtraColumns,
  onToggleExtraColumns,
  showTaxBreakupColumns,
  onToggleTaxBreakup,
  isDisplayMode,
  onAddBlankRow,
}) => {
  const { tr } = useTranslation();

  return (
    <div className="bg-surface-subtle px-3 py-1.5 border-b border-line flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5">
        <span className="text-xs font-semibold text-fg">{tr('Line Items')}</span>
        <span
          data-testid="voucher-item-count"
          className="text-2xs font-semibold px-1.5 py-0.5 rounded bg-surface border border-line text-accent lp-num"
        >
          {itemCount} {tr(itemCount === 1 ? 'item' : 'items')}
        </span>
        <span className="hidden md:inline text-[11px] text-fg-muted">
          Enter: Next &bull; Esc: Exit Grid &bull; Ctrl+A: Save &bull; Alt+D: Delete
        </span>
        {totalTradeDiscountPaise > 0 && (
          <span className="text-2xs font-semibold px-2 py-0.5 rounded bg-[var(--success-soft)] text-success lp-num">
            {tr('Trade Discount')}: −{formatPaise(totalTradeDiscountPaise)}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <button
          type="button"
          onClick={onToggleTaxBreakup}
          className={`px-2 py-1 rounded-md border transition ${
            showTaxBreakupColumns
              ? 'bg-accent-soft border-accent text-accent font-semibold'
              : 'bg-surface border-line text-fg-secondary hover:text-fg'
          }`}
        >
          {showTaxBreakupColumns ? tr('Hide GST Split') : tr('GST Split')}
        </button>

        <button
          type="button"
          onClick={onToggleExtraColumns}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border transition ${
            showExtraColumns
              ? 'bg-accent-soft border-accent text-accent font-semibold'
              : 'bg-surface border-line text-fg-secondary hover:text-fg'
          }`}
        >
          <Columns3 className="w-3.5 h-3.5" />
          <span>{tr('Batch / Godown')}</span>
        </button>

        {!isDisplayMode && (
          <button
            id="voucher-add-line-btn"
            type="button"
            onClick={onAddBlankRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-accent text-accent-fg font-semibold hover:opacity-90 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('Add Item')}</span>
          </button>
        )}
      </div>
    </div>
  );
};
