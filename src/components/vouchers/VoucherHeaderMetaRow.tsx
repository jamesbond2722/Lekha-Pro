import React from 'react';
import { SmartDateInput } from '../common/SmartDateInput';
import { useTranslation } from '../../i18n/LanguageContext';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function getIsoWeekday(isoDate: string): string {
  const parts = (isoDate || '').split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (Number.isNaN(dt.getTime())) return '';
  return WEEKDAYS[dt.getUTCDay()] || '';
}

interface VoucherHeaderMetaRowProps {
  voucherNumber: string;
  setVoucherNumber: (val: string) => void;
  voucherDate: string;
  setVoucherDate: (val: string) => void;
  currentDate: string;
  referenceNo: string;
  setReferenceNo: (val: string) => void;
  isBankVoucher: boolean;
  instrumentType: 'Cash' | 'Cheque' | 'NEFT' | 'UPI' | 'RTGS';
  setInstrumentType: (val: 'Cash' | 'Cheque' | 'NEFT' | 'UPI' | 'RTGS') => void;
  isInvoiceVoucher: boolean;
  isInterState: boolean;
  isTaxInclusive: boolean;
  setIsTaxInclusive: (val: boolean) => void;
  numInputRef: React.RefObject<HTMLInputElement>;
  dateInputRef: React.RefObject<HTMLInputElement>;
  instrumentRef: React.RefObject<HTMLSelectElement>;
  refInputRef: React.RefObject<HTMLInputElement>;
  handleDateKeyDown: (e: React.KeyboardEvent) => void;
  handleRefKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}

export const VoucherHeaderMetaRow: React.FC<VoucherHeaderMetaRowProps> = ({
  voucherNumber,
  setVoucherNumber,
  voucherDate,
  setVoucherDate,
  currentDate,
  referenceNo,
  setReferenceNo,
  isBankVoucher,
  instrumentType,
  setInstrumentType,
  isInvoiceVoucher,
  isInterState,
  isTaxInclusive,
  setIsTaxInclusive,
  numInputRef,
  dateInputRef,
  instrumentRef,
  refInputRef,
  handleDateKeyDown,
  handleRefKeyDown,
  disabled = false
}) => {
  const { t, tr } = useTranslation();
  const weekday = getIsoWeekday(voucherDate);

  return (
    <div className="bg-surface px-3 py-1.5 border-b border-line grid grid-cols-2 md:grid-cols-4 gap-2 text-xs shrink-0 font-sans">
      <div>
        <label className="block text-[11px] font-medium text-fg-secondary mb-0.5">{t('vchVoucherNo')}</label>
        <input
          ref={numInputRef}
          id="voucher-number-input"
          type="text"
          disabled={disabled}
          value={voucherNumber}
          onChange={(e) => setVoucherNumber(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              dateInputRef.current?.focus();
            }
          }}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1 text-xs font-semibold text-fg tabular-nums focus:outline-none focus:border-accent"
        />
      </div>
      <div>
        <label className="block text-[11px] font-medium text-fg-secondary mb-0.5">{t('vchDate')}</label>
        <div className="flex items-center gap-1.5">
          <SmartDateInput
            id="voucher-date-input"
            inputRef={dateInputRef}
            value={voucherDate}
            referenceDate={currentDate}
            onChange={(iso) => setVoucherDate(iso)}
            onKeyDown={handleDateKeyDown}
            ariaLabel="Voucher Date"
            className="w-full min-w-0 bg-app border border-line rounded-lg px-2.5 py-1 text-xs text-fg tabular-nums focus:outline-none focus:border-accent"
          />
          {weekday && (
            <span
              data-testid="voucher-date-weekday"
              className="text-[11px] font-semibold text-accent bg-accent-soft/60 border border-line rounded-md px-1.5 py-1 shrink-0"
              title={tr('Day of week')}
            >
              {tr(weekday)}
            </span>
          )}
        </div>
      </div>
      <div>
        <label className="block text-[11px] font-medium text-fg-secondary mb-0.5">
          {tr(isBankVoucher ? 'Instrument / Cheque / Ref' : 'Ref / Bill No.')}
        </label>
        <div className="flex items-center gap-1.5">
          {isBankVoucher && (
            <select
              ref={instrumentRef}
              aria-label="Payment or Receipt Mode"
              value={instrumentType}
              onChange={(e) => setInstrumentType(e.target.value as any)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  refInputRef.current?.focus();
                } else if (e.key === 'Backspace') {
                  e.preventDefault();
                  dateInputRef.current?.focus();
                }
              }}
              className="bg-app border border-line rounded-lg px-2 py-1 text-xs text-fg"
            >
              {['Cash', 'Cheque', 'NEFT', 'UPI', 'RTGS'].map((m) => (
                <option key={m} value={m}>{tr(m)}</option>
              ))}
            </select>
          )}
          <input
            id="voucher-ref-input"
            ref={refInputRef}
            type="text"
            disabled={disabled}
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            onKeyDown={handleRefKeyDown}
            placeholder={tr(isBankVoucher ? 'Cheque / UTR / Ref #' : 'Reference / PO #')}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1 text-xs text-fg focus:outline-none focus:border-accent"
          />
        </div>
      </div>
      {isInvoiceVoucher && (
        <div className="flex flex-col justify-end">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
              isInterState ? 'bg-accent-soft text-accent border-accent/40' : 'bg-surface-subtle text-success border-line'
            }`}>
              {tr(isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)')}
            </span>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setIsTaxInclusive(!isTaxInclusive)}
              title={tr('Switch between Tax-Exclusive Rate and MRP / Tax-Inclusive Rate')}
              className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                isTaxInclusive ? 'border-accent bg-accent-soft text-accent font-semibold' : 'border-line bg-surface-subtle text-fg-secondary hover:text-fg'
              }`}
            >
              {tr(isTaxInclusive ? 'Rate: Incl. Tax' : 'Rate: Excl. Tax')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
