import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { CalendarCheck2 } from 'lucide-react';

export interface PdcItem {
  id: string;
  voucher_number: string;
  voucher_type: string;
  date: string;
  party_name: string | null;
  total_paise: number;
  narration: string | null;
}

interface PdcRegisterSectionProps {
  items: PdcItem[];
  onRegularize: (voucherId: string) => Promise<void>;
}

export const PdcRegisterSection: React.FC<PdcRegisterSectionProps> = ({ items, onRegularize }) => {
  return (
    <div className="bg-surface border border-line rounded overflow-hidden shadow">
      <div className="px-4 py-2.5 border-b border-line flex justify-between items-center">
        <div>
          <h3 className="text-xs font-bold text-accent uppercase tracking-wider font-mono">
            Post-Dated Vouchers (PDC) Register ({items.length})
          </h3>
          <p className="text-xs text-fg-muted">
            Post-Dated receipts &amp; payments stay outside your books until you click Regularize
          </p>
        </div>
      </div>

      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-app text-fg-muted font-mono border-b border-line">
          <tr>
            <th className="p-2.5">Date</th>
            <th className="p-2.5">Voucher #</th>
            <th className="p-2.5">Type</th>
            <th className="p-2.5">Party / Ledger</th>
            <th className="p-2.5 text-right">Amount</th>
            <th className="p-2.5 text-center">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {items.length === 0 ? (
            <tr>
              <td colSpan={6} className="p-6 text-center text-fg-muted">
                No post-dated vouchers pending regularization.
              </td>
            </tr>
          ) : (
            items.map((p) => (
              <tr key={p.id}>
                <td className="p-2.5 font-mono">{p.date}</td>
                <td className="p-2.5 font-mono font-bold text-accent">{p.voucher_number}</td>
                <td className="p-2.5">{p.voucher_type}</td>
                <td className="p-2.5 font-semibold">{p.party_name || '-'}</td>
                <td className="p-2.5 text-right font-num font-bold">{formatPaise(p.total_paise)}</td>
                <td className="p-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => onRegularize(p.id)}
                    className="px-2.5 py-1 rounded bg-app border border-success text-success font-bold inline-flex items-center gap-1 hover:bg-surface"
                  >
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                    <span>Regularize to Books</span>
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
