import React from 'react';
import { formatPaise } from '../../utils/formatters';

export interface ReadOnlyVoucherLine {
  id?: string;
  ledgerId?: string;
  ledgerName: string;
  type: 'Dr' | 'Cr';
  amountPaise: number;
}

interface VoucherViewLedgerProps {
  entries: ReadOnlyVoucherLine[];
  totalDrPaise: number;
  totalCrPaise: number;
  hasHighlight: (key: string) => boolean;
}

export const VoucherViewLedger: React.FC<VoucherViewLedgerProps> = ({
  entries,
  totalDrPaise,
  totalCrPaise,
  hasHighlight
}) => (
  <div className="border-t border-line overflow-x-auto">
    <table className="w-full text-left border-collapse text-base lp-num">
      <thead className="bg-surface-subtle border-b border-line text-xs uppercase tracking-wide text-fg-secondary">
        <tr>
          <th className="py-2 px-4">Particulars (Ledger)</th>
          <th className="py-2 px-3 text-right w-40 text-debit">Debit (Dr)</th>
          <th className="py-2 px-4 text-right w-40 text-credit">Credit (Cr)</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {entries.map((line, idx) => {
          const changed = hasHighlight(`entry_${idx}`) || hasHighlight('entries');
          return (
            <tr
              key={line.id || idx}
              className={`lp-table-row ${changed ? 'bg-[var(--warning-soft)] font-semibold' : ''}`}
            >
              <td className="py-2 px-4 text-fg">
                <span
                  className={`inline-block w-8 font-mono text-xs font-bold mr-1.5 ${
                    line.type === 'Dr' ? 'text-debit' : 'text-credit'
                  }`}
                >
                  {line.type}
                </span>
                <span className="font-medium">{line.ledgerName || line.ledgerId || '—'}</span>
              </td>
              <td className="py-2 px-3 text-right text-debit font-medium">
                {line.type === 'Dr' ? `${formatPaise(line.amountPaise)} Dr` : ''}
              </td>
              <td className="py-2 px-4 text-right text-credit font-medium">
                {line.type === 'Cr' ? `${formatPaise(line.amountPaise)} Cr` : ''}
              </td>
            </tr>
          );
        })}
      </tbody>
      <tfoot className="bg-surface-subtle border-t-2 border-line-strong font-bold text-base">
        <tr>
          <td className="py-2.5 px-4 text-fg">Total</td>
          <td className="py-2.5 px-3 text-right text-debit">{formatPaise(totalDrPaise)} Dr</td>
          <td className="py-2.5 px-4 text-right text-credit">{formatPaise(totalCrPaise)} Cr</td>
        </tr>
      </tfoot>
    </table>
  </div>
);
