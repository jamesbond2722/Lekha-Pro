import React from 'react';
import { Receipt, Sparkles } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';
import type { VoucherFormReturn } from './useVoucherForm';

export const ImportedTaxBreakdownBanner: React.FC<{ form: VoucherFormReturn }> = ({ form }) => {
  const { tr, tm } = useTranslation();
  const summary = form.importedTaxSummary;
  if (!summary) return null;

  return (
    <div className="bg-surface rounded-xl border border-accent/40 px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-semibold text-accent shrink-0">
          <Receipt className="w-3.5 h-3.5" />
          <span>{tr('Voucher Tax & Round-Off Ledgers')}:</span>
        </span>
        {summary.taxLines.map((line, idx) => (
          <span
            key={`${line.ledgerId}_${idx}`}
            className="inline-flex items-center gap-1 bg-surface-subtle border border-line px-2 py-0.5 rounded-md font-mono tabular-nums text-fg"
          >
            <span>{tm(line.ledgerName)}</span>
            <strong className="text-accent">
              {formatPaise(line.amountPaise)} {line.type}
            </strong>
          </span>
        ))}
      </div>

      {summary.inferredSlabPercent && !form.isDisplayMode && (
        <button
          type="button"
          onClick={() => form.applyInferredGstSlab?.(summary.inferredSlabPercent!)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-accent bg-accent-soft text-accent font-semibold hover:opacity-90 transition shrink-0"
          title={tr('Fill 0% line items with the GST rate detected from this voucher tax')}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{tr(`Apply ${summary.inferredSlabPercent}% GST to Line Items`)}</span>
        </button>
      )}
    </div>
  );
};
