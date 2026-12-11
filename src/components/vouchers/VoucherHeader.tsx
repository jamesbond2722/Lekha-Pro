import React, { useRef, useEffect, useState } from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { Link2, SlidersHorizontal, X } from 'lucide-react';
import { LinkPendingNoteModal, type LinkableDocRow } from './LinkPendingNoteModal';
import { useApp } from '../../context/AppContext';
import { VoucherBankInstrumentBar } from './VoucherBankInstrumentBar';
import { useTranslation } from '../../i18n/LanguageContext';
import { VoucherTypeBar } from './VoucherTypeBar';
import { canStepBackOnBackspace } from '../../utils/formEnterFlow';
import { VoucherHeaderMetaRow } from './VoucherHeaderMetaRow';
import { useConfigKeyNavigation } from '../../hooks/useConfigKeyNavigation';
import { getCompanyDisplayName } from '../../utils/companyDisplay';
import { findFirstDataField } from './voucherFocus';
import { useVoucherInitialFocus } from './useVoucherInitialFocus';

interface VoucherHeaderProps {
  form: VoucherFormReturn;
}

export const VoucherHeader: React.FC<VoucherHeaderProps> = ({ form }) => {
  const { currentDate } = useApp();
  const { tr } = useTranslation();
  const {
    activeCompany, activeType, changeVoucherType, isVisualMode, setIsVisualMode,
    isOptional, setIsOptional, isPostDated, setIsPostDated, instrumentType, setInstrumentType,
    onClose, voucherNumber, setVoucherNumber, voucherDate, setVoucherDate,
    referenceNo, setReferenceNo, isInterState, isTaxInclusive, setIsTaxInclusive,
    isReverseCharge, setIsReverseCharge, isDisplayMode, editingVoucherId
  } = form;

  const isInvoiceVoucher =
    activeType === 'Sales' || activeType === 'Purchase' || activeType === 'Credit Note' || activeType === 'Debit Note';
  const isAccountingOnlyType = ['Contra', 'Payment', 'Receipt', 'Journal'].includes(activeType);
  const isBankVoucher = activeType === 'Payment' || activeType === 'Receipt' || activeType === 'Contra';
  const supportsDebitFirstToggle = isAccountingOnlyType;
  const showTypeBar = !isDisplayMode && !editingVoucherId;

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const canLinkNoteOrOrder = !isDisplayMode && (activeType === 'Sales' || activeType === 'Purchase');
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsMenuRef = useRef<HTMLDivElement>(null);
  const { handleKeyDown: handleOptionsKeyDown } = useConfigKeyNavigation({
    containerRef: optionsMenuRef,
    enabled: optionsOpen,
    autoFocusFirst: true,
    onConfirm: () => setOptionsOpen(false)
  });
  const numInputRef = useRef<HTMLInputElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const instrumentRef = useRef<HTMLSelectElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);

  useVoucherInitialFocus(activeType, Boolean(isDisplayMode), () => dateInputRef.current?.focus());

  useEffect(() => {
    if (!optionsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [optionsOpen]);

  const handleDateKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (isBankVoucher && instrumentRef.current) instrumentRef.current.focus();
      else refInputRef.current?.focus();
    } else if (e.key === 'Backspace' && canStepBackOnBackspace(e.target as HTMLElement | null)) {
      e.preventDefault();
      numInputRef.current?.focus();
      numInputRef.current?.select();
    }
  };

  const handleRefKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && canStepBackOnBackspace(e.currentTarget)) {
      e.preventDefault();
      if (isBankVoucher && instrumentRef.current) instrumentRef.current.focus();
      else dateInputRef.current?.focus();
      return;
    }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    findFirstDataField({ startAtLedger: false })?.focus();
  };

  const activeFlags = [
    isOptional ? tr('Optional') : null,
    isPostDated ? tr('PDC') : null,
    isReverseCharge ? tr('RCM') : null
  ].filter(Boolean) as string[];

  return (
    <>
      {/* Row 1: Calm Title, Options Popover & Close */}
      <div className="bg-surface px-3 py-1.5 border-b border-line flex items-center justify-between gap-2 shrink-0 font-sans">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs bg-accent-soft text-accent border border-line px-2 py-0.5 rounded-full font-semibold shrink-0">
            {tr(activeType)} {tr('Voucher')}
          </span>
          <span className="text-xs font-semibold text-fg truncate">{getCompanyDisplayName(activeCompany)}</span>
          {activeFlags.map((flag) => (
            <span key={flag} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-surface-subtle border border-warning text-warning shrink-0">
              {flag}
            </span>
          ))}
          {form.sourceVoucherId && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-soft border border-accent/40 text-accent shrink-0">
              <Link2 className="w-3 h-3" />
              <span>Linked Note/Order</span>
              {!isDisplayMode && (
                <button type="button" onClick={() => form.setSourceVoucherId?.(undefined)} aria-label="Unlink source document" className="hover:text-danger ml-0.5">×</button>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canLinkNoteOrOrder && (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setLinkModalOpen(true)}
              className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-lg bg-accent-soft hover:opacity-90 border border-accent/40 text-accent font-semibold transition"
            >
              <Link2 className="w-3 h-3" />
              <span>{tr('Link Note / Order')}</span>
            </button>
          )}
          {supportsDebitFirstToggle ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setIsVisualMode(!isVisualMode)}
              title={tr('Switch between Simple Entry and Double-Entry Dr/Cr table (Ctrl+H)')}
              className="text-xs px-2.5 py-0.5 rounded-lg bg-surface-subtle hover:bg-app border border-line text-fg-secondary hover:text-fg font-medium transition"
            >
              {activeType === 'Journal'
                ? isVisualMode ? tr('Table View') : tr('Debit-First View')
                : isVisualMode ? tr('Double Entry (Dr/Cr)') : tr('Simple Entry')}
            </button>
          ) : null}

          {!isDisplayMode && (
          <div className="relative" ref={optionsRef}>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setOptionsOpen((o) => !o)}
              aria-label="Voucher Options"
              aria-expanded={optionsOpen}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-xs font-medium transition ${
                activeFlags.length > 0
                  ? 'border-warning bg-surface-subtle text-warning font-semibold'
                  : 'border-line bg-surface-subtle hover:bg-app text-fg-secondary hover:text-fg'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>{tr('Options')}</span>
            </button>

            {optionsOpen && (
              <div
                ref={optionsMenuRef}
                role="menu"
                aria-label="Voucher options"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setOptionsOpen(false);
                    return;
                  }
                  handleOptionsKeyDown(e);
                }}
                className="absolute right-0 top-full mt-1 w-60 max-h-[calc(100vh-8rem)] overflow-y-auto bg-surface border border-line rounded-xl shadow-xl z-50 p-2 space-y-1.5 text-xs"
              >
                <button
                  type="button"
                  data-config-row="true"
                  aria-pressed={isOptional}
                  onClick={() => setIsOptional(!isOptional)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-accent flex items-center justify-between gap-2"
                >
                  <span>{tr(isOptional ? 'Optional (Non-Accounting)' : 'Regular Posting')}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${isOptional ? 'border-warning text-warning' : 'border-line text-fg-muted'}`}>
                    {isOptional ? tr('On') : tr('Off')}
                  </span>
                </button>
                {isBankVoucher && (
                  <button
                    type="button"
                    data-config-row="true"
                    aria-pressed={Boolean(isPostDated)}
                    onClick={() => setIsPostDated?.(!isPostDated)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-accent flex items-center justify-between gap-2"
                  >
                    <span>{tr(isPostDated ? 'Post-Dated (PDC)' : 'Current Dated')}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${isPostDated ? 'border-accent text-accent' : 'border-line text-fg-muted'}`}>
                      {isPostDated ? tr('PDC') : tr('Current')}
                    </span>
                  </button>
                )}
                {(activeType === 'Purchase' || activeType === 'Debit Note') && (
                  <button
                    type="button"
                    data-config-row="true"
                    aria-pressed={isReverseCharge}
                    onClick={() => setIsReverseCharge(!isReverseCharge)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-surface-subtle focus:outline-none focus:ring-2 focus:ring-accent flex items-center justify-between gap-2"
                  >
                    <span>{tr('Reverse Charge (RCM)')}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${isReverseCharge ? 'border-warning text-warning' : 'border-line text-fg-muted'}`}>
                      {isReverseCharge ? tr('On') : tr('Off')}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={onClose}
            aria-label="Close voucher"
            className="text-fg-muted hover:text-fg p-1 rounded-lg hover:bg-surface-subtle transition"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showTypeBar && <VoucherTypeBar activeType={activeType} onChangeType={changeVoucherType} />}
      <fieldset disabled={Boolean(isDisplayMode)} className="border-0 p-0 m-0 min-w-0">
        <VoucherHeaderMetaRow
          voucherNumber={voucherNumber}
          setVoucherNumber={setVoucherNumber}
          voucherDate={voucherDate}
          setVoucherDate={setVoucherDate}
          currentDate={currentDate}
          referenceNo={referenceNo}
          setReferenceNo={setReferenceNo}
          isBankVoucher={isBankVoucher}
          instrumentType={instrumentType}
          setInstrumentType={setInstrumentType}
          isInvoiceVoucher={isInvoiceVoucher}
          isInterState={isInterState}
          isTaxInclusive={isTaxInclusive}
          setIsTaxInclusive={setIsTaxInclusive}
          numInputRef={numInputRef}
          dateInputRef={dateInputRef}
          instrumentRef={instrumentRef}
          refInputRef={refInputRef}
          handleDateKeyDown={handleDateKeyDown}
          handleRefKeyDown={handleRefKeyDown}
          disabled={Boolean(isDisplayMode)}
        />
        <VoucherBankInstrumentBar form={form} />
      </fieldset>
      {canLinkNoteOrOrder && (
        <LinkPendingNoteModal
          isOpen={linkModalOpen}
          targetVoucherType={activeType}
          partyLedgerId={form.partyLedgerId}
          isInterState={isInterState}
          defaultGodownId={form.godowns?.[0]?.id || 'godown_main'}
          onClose={() => setLinkModalOpen(false)}
          onSelectDocument={(doc: LinkableDocRow, mappedEntries) => {
            form.setSourceVoucherId?.(doc.id);
            if (!form.referenceNo) setReferenceNo(doc.voucherNumber);
            if (!form.partyLedgerId && doc.partyLedgerId) form.setPartyLedgerId?.(doc.partyLedgerId);
            form.setStockEntries?.(mappedEntries);
          }}
        />
      )}
    </>
  );
};
