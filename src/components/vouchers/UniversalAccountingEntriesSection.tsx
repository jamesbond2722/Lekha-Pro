import React from 'react';
import type { VoucherFormReturn } from './useVoucherForm';
import { VoucherLedgerGrid } from './VoucherLedgerGrid';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

interface Props {
  form: VoucherFormReturn;
  onOpenBillModal?: (idx: number) => void;
  onOpenCostCentreModal?: (idx: number) => void;
}

/**
 * Displays or edits existing direct ledger / service lines when an invoice-class
 * voucher has zero stock items and zero structured charge rows.
 */
export const UniversalAccountingEntriesSection: React.FC<Props> = ({
  form,
  onOpenBillModal,
  onOpenCostCentreModal
}) => {
  const { tr } = useTranslation();
  const entries = (form.entries || []).filter((e) => e.ledgerId || e.ledgerName || e.amountPaise > 0);
  const hasStock = (form.stockEntries || []).length > 0;
  const hasCharges = (form.charges || []).length > 0;

  if (hasStock || hasCharges || entries.length === 0) return null;

  if (!form.isDisplayMode) {
    return (
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-fg-secondary px-1">
          {tr('Direct Ledger / Service Lines (Accounting Breakup)')}
        </div>
        <VoucherLedgerGrid
          form={form}
          onOpenBillModal={onOpenBillModal}
          onOpenCostCentreModal={onOpenCostCentreModal}
        />
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl border border-line shadow-sm overflow-hidden">
      <div className="bg-surface-subtle px-3 py-1.5 border-b border-line flex items-center justify-between text-xs">
        <span className="font-semibold text-fg">{tr('Direct Ledger / Service Lines')}</span>
        <span className="text-fg-muted tabular-nums">
          {entries.length} {tr(entries.length === 1 ? 'line' : 'lines')}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-line bg-surface-subtle/60 text-[11px] font-semibold text-fg-secondary">
              <th className="py-1.5 px-3 w-16">{tr('Dr/Cr')}</th>
              <th className="py-1.5 px-3">{tr('Account / Ledger')}</th>
              <th className="py-1.5 px-3 text-right">{tr('Debit (₹)')}</th>
              <th className="py-1.5 px-3 text-right">{tr('Credit (₹)')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {entries.map((e, idx) => (
              <tr key={e.id || idx} className="hover:bg-surface-subtle/40">
                <td className="py-1.5 px-3 font-semibold text-accent">{e.type}</td>
                <td className="py-1.5 px-3 text-fg font-medium">{e.ledgerName || '—'}</td>
                <td className="py-1.5 px-3 text-right tabular-nums text-fg">
                  {e.type === 'Dr' ? formatPaise(e.amountPaise) : ''}
                </td>
                <td className="py-1.5 px-3 text-right tabular-nums text-fg">
                  {e.type === 'Cr' ? formatPaise(e.amountPaise) : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
