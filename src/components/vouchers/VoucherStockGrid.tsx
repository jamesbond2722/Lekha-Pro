import React, { useEffect, useRef, useState } from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { useGridNavigation } from '../../shortcuts/useGridNavigation';
import { VoucherPartyCard } from './VoucherPartyCard';
import { VoucherStockRow } from './VoucherStockRow';
import { VoucherStockGridHeader } from './VoucherStockGridHeader';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import { inventoryAdvancedService } from '../../services/inventoryAdvancedService';
import type { BatchStock } from '../../../electron/engine/inventory/types';
import { PosBarcodeBar, usePosHardwareKeyCapture } from './PosBarcodeBar';

interface VoucherStockGridProps {
  form: VoucherFormReturn;
  onOpenBillModal?: (entryIdx: number) => void;
  onOpenCostCentreModal?: (entryIdx: number) => void;
}

/**
 * Phase 4A Stock Line-Item Grid (DC1 / RC-10):
 * Per-item Trade Discount columns (Disc % and Disc ₹) are ALWAYS visible
 * (no hidden toggle) and reduce taxable value prior to GST computation.
 */
export const VoucherStockGrid: React.FC<VoucherStockGridProps> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal,
}) => {
  const { tr, tm } = useTranslation();
  const { pluginSettings } = useApp();
  const {
    activeType,
    voucherDate,
    godowns = [],
    stockItems = [],
    openMasterModal,
    isInterState,
    isTaxInclusive,
    stockEntries,
    handleAddStockItem,
    handleUpdateStockEntry,
    handleRemoveStockEntry,
    handleSave,
  } = form;

  const [availableBatches, setAvailableBatches] = useState<BatchStock[]>([]);
  const pendingFocusRowRef = useRef<number | null>(null);
  const handleScannerGridKey = usePosHardwareKeyCapture(form, () => {});
  const isOutwardVoucher = [
    'Sales', 'Delivery Note', 'Purchase Return', 'Debit Note', 'Rejections Out', 'Material Out',
  ].includes(activeType);

  const hasExistingExtraValues = (stockEntries || []).some(
    (se) => Boolean(se.batchNo) || (se.freeQtyMilli || 0) > 0 || (se.serialNos?.length || 0) > 0,
  );
  const [showExtraColumns, setShowExtraColumns] = useState(hasExistingExtraValues);
  const [showTaxBreakupColumns, setShowTaxBreakupColumns] = useState(
    Boolean(pluginSettings?.showGstBreakup),
  );

  useEffect(() => {
    if (!showExtraColumns || !isOutwardVoucher) return;
    inventoryAdvancedService
      .getBatchStockReport({ asOfDate: voucherDate })
      .then((rows) => setAvailableBatches(rows || []))
      .catch((err) =>
        console.warn('[VoucherStockGrid] Batch stock report warning:', err instanceof Error ? err.message : String(err)),
      );
  }, [showExtraColumns, isOutwardVoucher, voucherDate]);

  const handleAddBlankRowAndFocus = () => {
    pendingFocusRowRef.current = stockEntries.length;
    handleAddStockItem('');
  };

  const handleInlineStockCreate = (rowIndex: number) => {
    openMasterModal('stockItem', (newId, newName) => {
      if (stockEntries[rowIndex]) {
        const item = stockItems.find((s) => s.id === newId);
        const stdRate = item?.standardSellingPricePaise || 0;
        handleUpdateStockEntry(rowIndex, {
          itemId: newId,
          itemName: item?.name || newName,
          hsnCode: item?.hsnCode || '9999',
          unitSymbol: item?.unitSymbol || 'Nos',
          ratePaise: stdRate,
          inclusiveRatePaise: isTaxInclusive ? stdRate : 0,
          isTaxInclusive,
          gstRatePercent: item?.gstRatePercent || 0,
        });
      } else {
        handleAddStockItem(newId, newName);
      }
      focusCell(rowIndex, 1);
    });
  };

  const { focusCell, handleCellKeyDown } = useGridNavigation({
    gridId: 'voucher_stock_grid',
    rowCount: stockEntries.length,
    colCount: 5,
    onAddRow: handleAddBlankRowAndFocus,
    onDeleteRow: (row) => handleRemoveStockEntry(row),
    onSave: () => handleSave(),
    onExitTop: () =>
      (
        document.getElementById('voucher-sales-ledger-select') ||
        document.getElementById('voucher-party-select') ||
        document.getElementById('voucher-ref-input')
      )?.focus(),
    onInlineCreate: (row) => handleInlineStockCreate(row),
    shouldCompleteOnLastCell: () => false,
    onCompleteGrid: () => {
      const narrationEl = document.getElementById('voucher-narration-input') as HTMLInputElement | null;
      narrationEl?.scrollIntoView?.({ block: 'nearest' });
      narrationEl?.focus();
      narrationEl?.select();
    },
  });

  useEffect(() => {
    if (pendingFocusRowRef.current === null) return;
    const targetRow = pendingFocusRowRef.current;
    if (targetRow < stockEntries.length) {
      pendingFocusRowRef.current = null;
      requestAnimationFrame(() => focusCell(targetRow, 0));
    }
  }, [stockEntries.length, focusCell]);

  const totalTradeDiscountPaise = (stockEntries || []).reduce((s, se) => s + (se.discountPaise || 0), 0);
  const stockOptions = stockItems.map((item) => {
    const loc = tm(item.name, item.localName);
    return {
      id: item.id,
      label: loc,
      subLabel: `HSN: ${item.hsnCode}`,
      badge: `Stock: ${item.currentQty} ${tm(item.unitSymbol)}`,
      searchText: `${item.name} ${loc} ${item.hsnCode} ${item.alias || ''}`,
    };
  });

  return (
    <div className="space-y-3">
      <VoucherPartyCard
        form={form}
        onOpenBillModal={onOpenBillModal}
        onOpenCostCentreModal={onOpenCostCentreModal}
      />

      <div
        onKeyDown={!form.isDisplayMode ? handleScannerGridKey : undefined}
        className="bg-surface rounded-lg border border-line overflow-hidden"
      >
        <VoucherStockGridHeader
          itemCount={stockEntries.length}
          totalTradeDiscountPaise={totalTradeDiscountPaise}
          showExtraColumns={showExtraColumns}
          onToggleExtraColumns={() => setShowExtraColumns((v) => !v)}
          showTaxBreakupColumns={showTaxBreakupColumns}
          onToggleTaxBreakup={() => setShowTaxBreakupColumns((v) => !v)}
          isDisplayMode={Boolean(form.isDisplayMode)}
          onAddBlankRow={handleAddBlankRowAndFocus}
        />

        {!form.isDisplayMode && <PosBarcodeBar form={form} />}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-surface-subtle border-b border-line text-fg-secondary font-semibold">
              <tr>
                <th className="py-1.5 px-2.5 min-w-[200px]">{tr('Item Description')}</th>
                {showExtraColumns && (
                  <>
                    <th className="py-1.5 px-2 w-24">{tr('Godown')}</th>
                    <th className="py-1.5 px-2 w-24">{tr('Batch / Exp')}</th>
                  </>
                )}
                {showTaxBreakupColumns && <th className="py-1.5 px-2 w-24">{tr('HSN')}</th>}
                <th className="py-1.5 px-2 text-right w-20">{tr('Qty')}</th>
                <th className="py-1.5 px-2 text-center w-16">{tr('Unit')}</th>
                <th className="py-1.5 px-2 text-right w-28">{tr('Rate (₹)')}</th>
                <th className="py-1.5 px-2 text-right w-16">{tr('Disc %')}</th>
                <th className="py-1.5 px-2 text-right w-24">{tr('Disc ₹')}</th>
                {showTaxBreakupColumns ? (
                  <>
                    <th className="py-1.5 px-2 text-right w-24">{tr('Taxable')}</th>
                    <th className="py-1.5 px-2 text-center w-20">{tr('GST %')}</th>
                    {isInterState ? (
                      <th className="py-1.5 px-2 text-right w-24">{tr('IGST')}</th>
                    ) : (
                      <>
                        <th className="py-1.5 px-2 text-right w-20">{tr('CGST')}</th>
                        <th className="py-1.5 px-2 text-right w-20">{tr('SGST')}</th>
                      </>
                    )}
                    <th className="py-1.5 px-2.5 text-right w-28">{tr('Net Total')}</th>
                  </>
                ) : (
                  <>
                    <th className="py-1.5 px-2 text-center w-20">{tr('GST %')}</th>
                    <th className="py-1.5 px-2.5 text-right w-28">{tr('Amount')}</th>
                  </>
                )}
                {!form.isDisplayMode && <th className="py-1.5 px-2 w-9" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stockEntries.map((entry, idx) => (
                <VoucherStockRow
                  key={entry.id || idx}
                  idx={idx}
                  rowCount={stockEntries.length}
                  se={entry}
                  stockItems={stockItems}
                  stockOptions={stockOptions}
                  godowns={godowns}
                  availableBatches={availableBatches}
                  isInterState={isInterState}
                  isInvoiceInclusive={isTaxInclusive}
                  isOutwardVoucher={isOutwardVoucher}
                  showDiscountColumns={true}
                  showExtraColumns={showExtraColumns}
                  showTaxBreakupColumns={showTaxBreakupColumns}
                  isDisplayMode={Boolean(form.isDisplayMode)}
                  onUpdate={handleUpdateStockEntry}
                  onRemove={handleRemoveStockEntry}
                  onAddNextRow={handleAddBlankRowAndFocus}
                  onInlineStockCreate={handleInlineStockCreate}
                  focusCell={focusCell}
                  handleCellKeyDown={handleCellKeyDown}
                />
              ))}
            </tbody>
          </table>
        </div>
        {!form.isDisplayMode && (
          <div className="bg-surface-subtle px-3 py-1.5 border-t border-line flex flex-wrap items-center justify-between gap-2 text-2xs text-fg-muted">
            <span>
              Tip: Press <strong className="text-fg">+</strong> on any item row to add the next item · Press <strong className="text-fg">Tab</strong> on Disc ₹ or <strong className="text-fg">Enter</strong> on an empty row to finish items.
            </span>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                const el = document.getElementById('voucher-narration-input') as HTMLInputElement | null;
                el?.scrollIntoView?.({ block: 'nearest' });
                el?.focus();
                el?.select();
              }}
              className="px-2.5 py-0.5 rounded border border-accent/40 bg-accent-soft text-accent font-semibold hover:opacity-90"
            >
              {tr('Done Adding Items → Narration')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
