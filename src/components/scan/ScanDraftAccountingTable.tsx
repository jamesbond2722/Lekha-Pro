import React from 'react';
import { formatPaise } from '../../utils/formatters';
import type { PurchaseVoucherDraft } from '../../../scan-engine/src/core/types';

interface ScanDraftAccountingTableProps {
  draft: PurchaseVoucherDraft;
}

/**
 * Classic line-item-wise Debit / Credit preview for scanned purchase bills.
 * Shows every Dr (Purchase / Input GST / Round Off) and Cr (Supplier / Round Off)
 * entry with integer-paise totals before opening the Purchase voucher modal.
 */
export const ScanDraftAccountingTable: React.FC<ScanDraftAccountingTableProps> = ({ draft }) => {
  if (!draft.ledgerLines || draft.ledgerLines.length === 0) return null;

  const isBalanced = draft.totalDrPaise === draft.totalCrPaise && draft.totalDrPaise > 0;

  return (
    <div className="border border-line rounded overflow-hidden text-xs bg-app">
      <div className="px-2.5 py-1.5 bg-surface-subtle border-b border-line flex items-center justify-between">
        <span className="font-semibold text-fg">Debit / Credit Accounting Entry Preview</span>
        <span
          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
            isBalanced ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'
          }`}
        >
          {isBalanced ? 'Dr = Cr Balanced' : 'Check Dr / Cr Totals'}
        </span>
      </div>
      <table className="w-full text-xs">
        <thead className="bg-surface text-fg-muted border-b border-line">
          <tr>
            <th className="px-2 py-1 text-left w-12">Dr/Cr</th>
            <th className="px-2 py-1 text-left">Particulars (Ledger)</th>
            <th className="px-2 py-1 text-right w-24">Debit (₹)</th>
            <th className="px-2 py-1 text-right w-24">Credit (₹)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {draft.ledgerLines.map((ln, idx) => (
            <tr key={`${ln.side}-${ln.ledgerName}-${idx}`} className="bg-surface/40">
              <td className="px-2 py-1 font-mono font-bold">
                <span className={ln.side === 'Dr' ? 'text-accent' : 'text-success'}>{ln.side}</span>
              </td>
              <td className="px-2 py-1 text-fg">
                <span>{ln.ledgerName}</span>
                {ln.note && <span className="ml-1.5 text-[10px] text-fg-muted">({ln.note})</span>}
              </td>
              <td className="px-2 py-1 text-right tabular-nums lp-num font-medium">
                {ln.side === 'Dr' ? formatPaise(ln.amountPaise, false) : ''}
              </td>
              <td className="px-2 py-1 text-right tabular-nums lp-num font-medium">
                {ln.side === 'Cr' ? formatPaise(ln.amountPaise, false) : ''}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-surface-subtle border-t border-line font-semibold">
          <tr>
            <td colSpan={2} className="px-2 py-1 text-right text-fg-muted">Total</td>
            <td className="px-2 py-1 text-right tabular-nums lp-num">{formatPaise(draft.totalDrPaise, false)}</td>
            <td className="px-2 py-1 text-right tabular-nums lp-num">{formatPaise(draft.totalCrPaise, false)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
