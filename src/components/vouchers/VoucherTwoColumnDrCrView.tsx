import React from 'react';
import type { VoucherEntry } from '../../types';
import { formatPaise } from '../../utils/formatters';

interface VoucherTwoColumnDrCrViewProps {
  entries: VoucherEntry[];
}

export const VoucherTwoColumnDrCrView: React.FC<VoucherTwoColumnDrCrViewProps> = ({ entries }) => {
  const drEntries = entries.filter((e) => e.type === 'Dr');
  const crEntries = entries.filter((e) => e.type === 'Cr');
  const totalDr = drEntries.reduce((s, e) => s + (e.amountPaise || 0), 0);
  const totalCr = crEntries.reduce((s, e) => s + (e.amountPaise || 0), 0);

  return (
    <div className="bg-surface border border-line rounded-xl overflow-hidden text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-line">
        <div>
          <div className="px-3 py-2 bg-surface-subtle border-b border-line font-semibold text-fg-secondary flex justify-between">
            <span>Debit (Dr) Particulars</span>
            <span>Amount (₹)</span>
          </div>
          <div className="divide-y divide-line">
            {drEntries.map((e, i) => (
              <div key={e.id || i} className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-medium text-fg">{e.ledgerName || e.ledgerId}</span>
                <span className="tabular-nums font-semibold text-fg">{formatPaise(e.amountPaise, false)}</span>
              </div>
            ))}
            {drEntries.length === 0 && (
              <div className="px-3 py-3 text-fg-muted">No debit lines</div>
            )}
          </div>
        </div>

        <div>
          <div className="px-3 py-2 bg-surface-subtle border-b border-line font-semibold text-fg-secondary flex justify-between">
            <span>Credit (Cr) Particulars</span>
            <span>Amount (₹)</span>
          </div>
          <div className="divide-y divide-line">
            {crEntries.map((e, i) => (
              <div key={e.id || i} className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-medium text-fg">{e.ledgerName || e.ledgerId}</span>
                <span className="tabular-nums font-semibold text-fg">{formatPaise(e.amountPaise, false)}</span>
              </div>
            ))}
            {crEntries.length === 0 && (
              <div className="px-3 py-3 text-fg-muted">No credit lines</div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 border-t-2 border-accent bg-accent-soft/40 font-bold tabular-nums">
        <div className="px-3 py-2 flex justify-between">
          <span>Total Debit</span>
          <span>{formatPaise(totalDr)}</span>
        </div>
        <div className="px-3 py-2 flex justify-between border-t md:border-t-0 md:border-l border-line">
          <span>Total Credit</span>
          <span>{formatPaise(totalCr)}</span>
        </div>
      </div>
    </div>
  );
};
