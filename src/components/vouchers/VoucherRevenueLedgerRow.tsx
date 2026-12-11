import React, { useMemo } from 'react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import { LedgerPicker } from '../common/LedgerPicker';
import { useAlterMaster } from '../masters/useAlterMaster';
import { computeLedgerClosingSigned } from './voucherCurBalance';
import type { VoucherFormReturn } from './useVoucherForm';

interface Props {
  form: VoucherFormReturn;
}

export const VoucherRevenueLedgerRow: React.FC<Props> = ({ form }) => {
  const { tr } = useTranslation();
  const { activeType, ledgers = [], groups = [], vouchers = [], salesLedgerId, setSalesLedgerId, isDisplayMode } = form;
  const { alterLedger, modal: alterModal } = useAlterMaster();

  const isSupported = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(activeType);
  const isSalesSide = activeType === 'Sales' || activeType === 'Credit Note';
  const label =
    activeType === 'Sales'
      ? 'Sales Ledger'
      : activeType === 'Purchase'
        ? 'Purchase Ledger'
        : activeType === 'Credit Note'
          ? 'Sales Return Ledger'
          : 'Purchase Return Ledger';

  const selectedLedger = ledgers.find((l) => l.id === salesLedgerId);
  const closingSigned = useMemo(
    () => computeLedgerClosingSigned(selectedLedger, vouchers),
    [selectedLedger, vouchers]
  );

  const focusFirstStockRow = () => {
    const row0 = document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null;
    if (row0) {
      row0.focus();
      return;
    }
    document.getElementById('voucher-add-line-btn')?.click();
    requestAnimationFrame(() => {
      (document.querySelector('[data-grid-id="voucher_stock_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement | null)?.focus();
    });
  };

  const focusNextAfterSalesLedger = () => {
    const cashBuyerNameInput = document.getElementById('voucher-cash-buyer-name') as HTMLInputElement | null;
    const hasBuyerName = Boolean((form.voucherDraft?.draft?.cashBuyerName || '').trim());
    if (cashBuyerNameInput && !cashBuyerNameInput.disabled && !hasBuyerName) {
      cashBuyerNameInput.focus();
      return;
    }
    focusFirstStockRow();
  };

  if (!isSupported) return null;

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-line/70">
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <label htmlFor="voucher-sales-ledger-select" className="text-xs font-semibold text-fg-secondary shrink-0 min-w-[110px]">
          {tr(label)}:
        </label>
        <div className="flex-1 max-w-md min-w-0">
          <LedgerPicker
            id="voucher-sales-ledger-select"
            voucherType={activeType}
            field={isSalesSide ? 'sales' : 'purchase'}
            ledgers={ledgers}
            groups={groups}
            keepIds={salesLedgerId ? [salesLedgerId] : []}
            recentScope={`revenue:${activeType}`}
            value={salesLedgerId}
            placeholder={tr(`Select ${label.toLowerCase()}...`)}
            openOnFocus={!isDisplayMode}
            disabled={Boolean(isDisplayMode)}
            onChange={(id) => setSalesLedgerId?.(id)}
            onEnter={focusNextAfterSalesLedger}
            onTab={focusNextAfterSalesLedger}
            onBackspace={() => document.getElementById('voucher-party-select')?.focus()}
            onEsc={() => document.getElementById('voucher-party-select')?.focus()}
            onAlter={alterLedger}
          />
        </div>
      </div>

      {selectedLedger && (
        <div className="text-xs bg-surface-subtle px-3 py-1.5 rounded-lg border border-line shrink-0 tabular-nums">
          <span className="text-fg-muted">{tr('Cur Bal')}: </span>
          <span className={`font-bold ${closingSigned >= 0 ? 'text-fg' : 'text-success'}`}>
            {formatPaise(Math.abs(closingSigned))} {closingSigned >= 0 ? 'Dr' : 'Cr'}
          </span>
        </div>
      )}
      {alterModal}
    </div>
  );
};
