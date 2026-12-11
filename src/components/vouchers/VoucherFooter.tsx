import React, { useEffect, useMemo, useRef } from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import { Check, CheckCircle2, AlertCircle, RotateCcw, Sparkles, CalendarClock } from 'lucide-react';
import { useShortcut } from '../../shortcuts/useShortcut';
import { suggestVoucherNarration } from '../../shared/narrationHelper';
import { NON_ACCOUNTING_STOCK_TYPES } from './voucherExtrasHelpers';
import { useTranslation } from '../../i18n/LanguageContext';
import { appConfirm } from '../../utils/appDialog';
import { canStepBackOnBackspace } from '../../utils/formEnterFlow';
import { shouldNarrationBackspaceStepBack } from './voucherNavHelpers';
import { VoucherExportSection } from './VoucherExportSection';
import { Rule46WarningsCard } from '../gst/Rule46WarningsCard';
import { validateRule46Invoice } from '../../../electron/engine/gst/rule46Validator';
import { useGstApplicability } from '../gst/useGstApplicability';
import { validateIndianGstin } from '../../shared/gstinValidator';

interface VoucherFooterProps {
  form: VoucherFormReturn;
  onOpenRecurring?: () => void;
  showNarration?: boolean;
  showActionBar?: boolean;
}

export const VoucherFooter: React.FC<VoucherFooterProps> = ({
  form,
  onOpenRecurring,
  showNarration = true,
  showActionBar = true
}) => {
  const { t, tr } = useTranslation();
  const { openVoucherModal, deleteVoucher } = form;
  const {
    narration,
    setNarration,
    validation,
    handleSave,
    onClose
  } = form;

  const autoNarrationEnabled = form.autoNarrationEnabled !== false;
  const lastAutoRef = useRef<string>('');
  const isEditing = Boolean(form.voucherDraft?.draft?.editingVoucherId);

  const narrationPristineRef = useRef(true);
  const partyLedger = useMemo(() => {
    if (!form.partyLedgerId || !form.ledgers) return undefined;
    return form.ledgers.find((l) => l.id === form.partyLedgerId);
  }, [form.partyLedgerId, form.ledgers]);
  const partyName = partyLedger?.name;

  const partyEntryPaise = useMemo(() => {
    const isInv = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(form.activeType);
    if (!isInv || !form.partyLedgerId) return 0;
    return form.entries.find((e) => e.ledgerId === form.partyLedgerId)?.amountPaise || 0;
  }, [form.activeType, form.partyLedgerId, form.entries]);

  const totalPaise = Math.max(validation.totalDrPaise || 0, validation.totalCrPaise || 0);
  const billTotalPaise = partyEntryPaise > 0 ? partyEntryPaise : totalPaise;

  const suggestedNarration = useMemo(() => {
    if (!form.activeType) return '';
    return suggestVoucherNarration({
      voucherType: form.activeType,
      partyName,
      entries: form.entries,
      stockEntries: form.stockEntries,
      referenceNo: form.referenceNo,
      voucherNumber: form.voucherNumber,
      totalPaise,
      ledgers: form.ledgers
    });
  }, [
    form.activeType,
    partyName,
    form.entries,
    form.stockEntries,
    form.referenceNo,
    form.voucherNumber,
    totalPaise,
    form.ledgers
  ]);

  useEffect(() => {
    if (!autoNarrationEnabled || isEditing || !suggestedNarration) return;
    const trimmed = (narration || '').trim();
    if (!trimmed || narration === lastAutoRef.current) {
      if (narration !== suggestedNarration) {
        lastAutoRef.current = suggestedNarration;
        setNarration(suggestedNarration);
      }
    }
  }, [autoNarrationEnabled, isEditing, suggestedNarration, narration, setNarration]);

  const isStockOnly = NON_ACCOUNTING_STOCK_TYPES.includes(form.activeType);
  const stockHasItems = (form.stockEntries || []).some((se) => se.qty > 0);
  const canSave = isStockOnly ? stockHasItems : validation.isBalanced;

  const existingVoucher = isEditing && form.editingVoucherId
    ? form.vouchers?.find((v) => v.id === form.editingVoucherId)
    : undefined;

  const handleDuplicateCurrent = () => {
    if (!existingVoucher) return;
    openVoucherModal?.(existingVoucher.voucherType, { ...existingVoucher, _isDuplicate: true } as any);
  };

  const handleCancelCurrent = async () => {
    if (!existingVoucher || !deleteVoucher) return;
    if (await appConfirm(`Void/cancel ${existingVoucher.voucherType} ${existingVoucher.voucherNumber}?`, 'Cancel Voucher')) {
      await deleteVoucher(existingVoucher.id);
      form.forceCloseVoucherTab();
    }
  };

  useShortcut({
    scope: 'voucher',
    includeGlobal: false,
    enabled: showActionBar,
    handlers: {
      save_voucher: () => {
        if (canSave && !form.isDisplayMode) handleSave();
      },
      alter_voucher: () => {
        if (form.isDisplayMode) form.setDisplayMode?.(false);
      },
      duplicate_voucher: handleDuplicateCurrent,
      cancel_voucher: () => { void handleCancelCurrent(); }
    }
  });

  const focusLastGridAmount = () => {
    const ledgerCells = Array.from(document.querySelectorAll<HTMLElement>('[data-grid-id="voucher_ledger_grid"][data-grid-col="2"], [data-grid-id="voucher_stock_grid"][data-grid-col="4"], [data-grid-id="voucher_stock_grid"][data-grid-col="2"], [id^="voucher-guided-credit-amt-"], [id^="voucher-simple-amt-"]'));
    const target = ledgerCells[ledgerCells.length - 1];
    target?.scrollIntoView?.({ block: 'nearest' });
    target?.focus();
    if (target instanceof HTMLInputElement) target.select?.();
  };

  const isSalesInvoice = form.activeType === 'Sales';
  const isPurchaseInvoice = form.activeType === 'Purchase';
  const { result: gstApp } = useGstApplicability(form.activeCompany?.gstin, form.voucherDate);
  const partyGstinCheck = useMemo(() => {
    if (!partyLedger?.gstin) return null;
    return validateIndianGstin(partyLedger.gstin);
  }, [partyLedger?.gstin]);
  const voucherGstEffectPaise = useMemo(() => {
    return (form.stockEntries || []).reduce(
      (s, se) => s + (se.cgstPaise || 0) + (se.sgstPaise || 0) + (se.igstPaise || 0),
      0
    );
  }, [form.stockEntries]);
  const rule46Check = useMemo(() => {
    if (!isSalesInvoice || !form.activeCompany?.gstin) return null;
    return validateRule46Invoice({
      documentType: 'invoice',
      serialNo: form.voucherNumber || 'INV-1',
      supplierGstin: form.activeCompany.gstin,
      supplierStateCode: form.activeCompany.stateCode || form.activeCompany.gstin.slice(0, 2),
      recipientGstin: partyLedger?.gstin || undefined,
      recipientStateCode: partyLedger?.stateCode || (partyLedger?.gstin ? partyLedger.gstin.slice(0, 2) : undefined),
      placeOfSupplyCode: partyLedger?.stateCode || form.activeCompany.stateCode || '29',
      voucherDate: form.voucherDate,
      annualTurnoverPaise: (form.activeCompany as any)?.annualTurnoverPaise || 0,
      lines: (form.stockEntries || [])
        .filter((se) => se.itemId)
        .map((se) => ({
          hsn: se.hsnCode || '',
          isService: false,
          qtyMilli: se.qtyMilli || 1000,
          taxablePaise: se.amountPaise || 0,
          gstRatePercent: se.gstRatePercent || 0,
        })),
    });
  }, [isSalesInvoice, form.activeCompany, form.voucherNumber, partyLedger, form.voucherDate, form.stockEntries]);

  return (
    <>
      {partyGstinCheck && !partyGstinCheck.valid && (
        <div className="px-2.5 py-1 rounded border border-warning/40 bg-warning/10 text-warning text-xs">
          Party GSTIN warning ({partyLedger?.gstin}): {partyGstinCheck.error}
        </div>
      )}
      {gstApp.isRegistered && (isSalesInvoice || isPurchaseInvoice) && voucherGstEffectPaise > 0 && (
        <div className="px-2.5 py-1 rounded border border-line bg-surface-subtle text-xs text-fg-secondary flex items-center justify-between">
          <span>
            GST payable effect:{' '}
            <strong className="text-fg">
              {isSalesInvoice
                ? `Output ${formatPaise(voucherGstEffectPaise)}`
                : `ITC ${formatPaise(voucherGstEffectPaise)}`}
            </strong>
          </span>
          <span className="text-[11px] text-fg-muted">
            {form.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}
          </span>
        </div>
      )}
      {isSalesInvoice && (gstApp.features.exportSection.applicable || gstApp.features.sezSection.applicable || partyLedger?.stateCode === '96' || partyLedger?.stateCode === '97') && (
        <VoucherExportSection
          exportType={(form.voucherDraft?.draft as any)?.exportType || null}
          shippingBillNo={(form.voucherDraft?.draft as any)?.shippingBillNo || null}
          shippingBillDate={(form.voucherDraft?.draft as any)?.shippingBillDate || null}
          portCode={(form.voucherDraft?.draft as any)?.portCode || null}
          lutRef={(form.voucherDraft?.draft as any)?.lutRef || null}
          partyStateCode={partyLedger?.stateCode || null}
          onChange={(patch) => form.voucherDraft?.updateDraft?.(patch as any)}
        />
      )}
      {rule46Check && gstApp.features.rule46InvoiceChecks.applicable && (() => {
        const filteredWarnings = (rule46Check.warnings || []).filter((w: any) => {
          const msg = `${w?.title || ''} ${w?.message || ''}`;
          if (!form.isInterState && /POS matches supplier state/i.test(msg)) return false;
          return true;
        });
        return filteredWarnings.length > 0 ? <Rule46WarningsCard result={{ ...rule46Check, warnings: filteredWarnings }} /> : null;
      })()}
      {showNarration && <div className="bg-surface px-3 py-2 rounded-xl border border-line shadow-sm space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="block text-[11px] font-medium text-fg-secondary">
            {t('vchNarration')}
          </label>
          <div className="flex items-center gap-3">
            {form.lastSameTypeNarration && narration !== form.lastSameTypeNarration && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  lastAutoRef.current = form.lastSameTypeNarration;
                  setNarration(form.lastSameTypeNarration);
                }}
                className="text-[11px] text-fg-secondary hover:text-accent flex items-center space-x-1 font-medium"
                title="Repeat previous voucher narration (Ctrl+R)"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{tr('Repeat Prev (Ctrl+R)')}</span>
              </button>
            )}
            {suggestedNarration && narration !== suggestedNarration && (
              <button
                type="button"
                tabIndex={-1}
                onClick={() => { lastAutoRef.current = suggestedNarration; setNarration(suggestedNarration); }}
                className="text-[11px] text-accent hover:underline flex items-center space-x-1 font-medium"
              >
                <Sparkles className="w-3 h-3" />
                <span>{tr('Use Suggested')}</span>
              </button>
            )}
          </div>
        </div>
        <input
          id="voucher-narration-input"
          type="text"
          value={narration}
          onFocus={() => {
            narrationPristineRef.current = true;
          }}
          onChange={(e) => {
            narrationPristineRef.current = false;
            setNarration(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
              narrationPristineRef.current = false;
            }
            if ((e.ctrlKey || e.altKey) && e.key.toLowerCase() === 'r' && form.lastSameTypeNarration) {
              e.preventDefault();
              lastAutoRef.current = form.lastSameTypeNarration;
              narrationPristineRef.current = true;
              setNarration(form.lastSameTypeNarration);
              return;
            }
            if (e.ctrlKey && e.key.toLowerCase() === 'a') {
              if (canSave) { e.preventDefault(); handleSave(); }
              return;
            }
            if (
              e.key === 'Backspace' &&
              (shouldNarrationBackspaceStepBack({
                isPristine: narrationPristineRef.current,
                value: e.currentTarget.value,
                selectionStart: e.currentTarget.selectionStart ?? 0,
                selectionEnd: e.currentTarget.selectionEnd ?? 0,
              }) ||
                canStepBackOnBackspace(e.currentTarget))
            ) {
              e.preventDefault();
              focusLastGridAmount();
              return;
            }
            if (e.key === 'Enter') {
              e.preventDefault();
              const saveBtn = document.getElementById('voucher-save-btn') as HTMLButtonElement | null;
              if (saveBtn && !saveBtn.disabled) saveBtn.focus();
              else if (canSave) handleSave();
            }
          }}
          placeholder={tr('e.g. Being payment made against Invoice #... (Enter → Save, Backspace ← Grid, Ctrl+A Save)')}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
        />
        <div className="text-[11px] text-fg-secondary flex items-center justify-between gap-2 pt-0.5 border-t border-line/60">
          <span className="text-fg-muted shrink-0">{t('invAmountInWords')}:</span>
          <span className="font-semibold text-fg text-right truncate">
            {numberToIndianWords(billTotalPaise)}
          </span>
        </div>
      </div>}

      {showActionBar && <div className="bg-surface border border-line rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 shadow-sm">
        {/* Double-entry verification status banner */}
        <div className="flex items-center space-x-3">
          {isStockOnly ? (
            <div className="flex items-center space-x-2 text-success bg-[var(--success-soft)] px-3 py-1.5 rounded-lg border border-success/30 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>
                {stockHasItems ? `${tr('Ready to save')} (${form.stockEntries.length})` : tr('Add at least 1 stock item to save')}
              </span>
            </div>
          ) : validation.isBalanced ? (
            <div className="flex items-center space-x-2 text-success bg-[var(--success-soft)] px-3 py-1.5 rounded-lg border border-success/30 text-xs font-semibold tabular-nums">
              <CheckCircle2 className="w-4 h-4 text-success" />
              <span>
                {billTotalPaise > 0 && billTotalPaise !== validation.totalDrPaise
                  ? `${tr('Bill Net')}: ${formatPaise(billTotalPaise)} · ${tr('Balanced')}: Dr ${formatPaise(validation.totalDrPaise)} = Cr ${formatPaise(validation.totalCrPaise)}`
                  : `${tr('Balanced')}: Dr ${formatPaise(validation.totalDrPaise)} = Cr ${formatPaise(validation.totalCrPaise)}`}
              </span>
            </div>
          ) : validation.totalDrPaise === 0 && validation.totalCrPaise === 0 ? (
            <div className="flex items-center space-x-2 text-fg-secondary bg-surface-subtle px-3 py-1.5 rounded-lg border border-line text-xs font-medium tabular-nums">
              <span>{tr('Enter line items or ledger amounts to balance')}</span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 text-danger bg-[var(--danger-soft)] px-3 py-1.5 rounded-lg border border-danger/30 text-xs font-semibold tabular-nums">
              <AlertCircle className="w-4 h-4 text-danger" />
              <span>
                {tr('Unbalanced')}: Dr {formatPaise(validation.totalDrPaise)} ≠ Cr {formatPaise(validation.totalCrPaise)} ({tr('Diff')}: {formatPaise(validation.diffPaise)})
              </span>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center space-x-2">
          {onOpenRecurring && !form.isDisplayMode && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onOpenRecurring}
              title={tr('Save as Recurring Template or post due recurring vouchers')}
              className="px-3 py-2 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg text-xs font-medium flex items-center space-x-1.5 transition"
            >
              <CalendarClock className="w-3.5 h-3.5 text-accent" />
              <span>{tr('Recurring')}</span>
            </button>
          )}
          <button
            id="voucher-cancel-btn"
            type="button"
            onClick={onClose}
            onKeyDown={(e) => {
              if (e.key === 'Backspace') { e.preventDefault(); document.getElementById('voucher-narration-input')?.focus(); }
              else if (e.key === 'ArrowRight') { e.preventDefault(); document.getElementById('voucher-save-btn')?.focus(); }
            }}
            className="px-4 py-2 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg text-xs font-medium transition"
          >
            {form.isDisplayMode ? `${tr('Close')} (Esc)` : `${t('vchCancel')} (Esc)`}
          </button>

          {!form.isDisplayMode && (
            <button
              id="voucher-save-btn"
              type="button"
              disabled={!canSave}
              onClick={handleSave}
              onKeyDown={(e) => {
                if (e.key === 'Backspace') { e.preventDefault(); document.getElementById('voucher-narration-input')?.focus(); }
                else if (e.key === 'ArrowLeft') { e.preventDefault(); document.getElementById('voucher-cancel-btn')?.focus(); }
              }}
              className={`px-5 py-2 rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm transition focus:outline-none focus:ring-2 focus:ring-accent ${
                canSave
                  ? 'bg-accent text-accent-fg hover:opacity-95 cursor-pointer'
                  : 'bg-surface-subtle text-fg-muted border border-line cursor-not-allowed opacity-60'
              }`}
              title={canSave ? 'Save Voucher (Ctrl+A)' : 'Voucher must be complete before saving'}
            >
              <Check className="w-4 h-4" />
              <span>{t('vchSaveVoucher')} (Ctrl+A)</span>
            </button>
          )}
        </div>
      </div>}
    </>
  );
};
