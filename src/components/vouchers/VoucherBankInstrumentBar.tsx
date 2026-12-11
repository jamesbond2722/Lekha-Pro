import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';

interface VoucherBankInstrumentBarProps {
  form: VoucherFormReturn;
}

/**
 * Displays inline Cheque/UTR/Bank details directly during Payment, Receipt, or Contra entry.
 */
export const VoucherBankInstrumentBar: React.FC<VoucherBankInstrumentBarProps> = ({ form }) => {
  const {
    activeType,
    instrumentType,
    chequeDate,
    setChequeDate,
    bankName,
    setBankName,
    acPayee,
    setAcPayee
  } = form;

  const isBankVoucher = activeType === 'Payment' || activeType === 'Receipt' || activeType === 'Contra';
  if (!isBankVoucher || instrumentType === 'Cash') return null;

  return (
    <div className="bg-app px-4 py-2 border-b border-line flex flex-wrap items-center gap-3 text-xs font-sans shrink-0">
      <span className="font-mono font-bold uppercase text-accent">
        {instrumentType} Details:
      </span>

      <div className="flex items-center gap-1.5">
        <label htmlFor="vch-inst-date" className="text-fg-muted font-medium">
          {instrumentType === 'Cheque' ? 'Cheque Date:' : 'Transfer Date:'}
        </label>
        <input
          id="vch-inst-date"
          type="date"
          value={chequeDate}
          onChange={(e) => setChequeDate(e.target.value)}
          className="bg-surface border border-line rounded px-2 py-1 text-xs font-mono text-fg focus:outline-none focus:border-accent"
        />
      </div>

      <div className="flex items-center gap-1.5 flex-1 min-w-[180px] max-w-xs">
        <label htmlFor="vch-bank-name" className="text-fg-muted font-medium whitespace-nowrap">
          Drawee / Bank:
        </label>
        <input
          id="vch-bank-name"
          type="text"
          value={bankName}
          onChange={(e) => setBankName(e.target.value)}
          placeholder="e.g. HDFC Bank / SBI Main"
          className="w-full bg-surface border border-line rounded px-2 py-1 text-xs text-fg focus:outline-none focus:border-accent"
        />
      </div>

      {instrumentType === 'Cheque' && (
        <label className="flex items-center gap-1.5 cursor-pointer text-fg font-semibold select-none">
          <input
            type="checkbox"
            checked={acPayee}
            onChange={(e) => setAcPayee(e.target.checked)}
            className="rounded border-line accent-accent"
          />
          <span>A/c Payee Only</span>
        </label>
      )}
    </div>
  );
};
