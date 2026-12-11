import React from 'react';
import { AllocationSummary } from '../../types/partner';
import { formatPaise } from '../../utils/formatters';

interface AllocationSummaryViewProps {
  summary: AllocationSummary;
  postSuccess: boolean;
}

export const AllocationSummaryView: React.FC<AllocationSummaryViewProps> = ({
  summary,
  postSuccess
}) => {
  return (
    <div className="space-y-4">
      {postSuccess && (
        <div className="p-3 bg-app border border-success text-success rounded font-bold">
          ✓ Allocation journal vouchers successfully posted to SQLite books!
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-4 gap-3 bg-app p-3 rounded border border-line text-center font-mono">
        <div>
          <div className="text-xs text-fg-muted uppercase">Net Profit</div>
          <div className="font-bold text-fg text-sm">{formatPaise(summary.netProfitPaise)}</div>
        </div>
        <div>
          <div className="text-xs text-fg-muted uppercase">Total Interest</div>
          <div className="font-bold text-accent text-sm">-{formatPaise(summary.totalInterestPaise)}</div>
        </div>
        <div>
          <div className="text-xs text-fg-muted uppercase">Total Remuneration</div>
          <div className="font-bold text-accent text-sm">-{formatPaise(summary.totalRemunerationPaise)}</div>
        </div>
        <div>
          <div className="text-xs text-fg-muted uppercase">Distributable Surplus</div>
          <div className="font-bold text-success text-sm">{formatPaise(summary.remainingProfitPaise)}</div>
        </div>
      </div>

      {/* Allocation Grid */}
      <div className="border border-line rounded overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-surface text-fg-muted font-bold border-b border-line">
            <tr>
              <th className="p-2">Partner</th>
              <th className="p-2 text-right">Capital Base</th>
              <th className="p-2 text-right">Interest</th>
              <th className="p-2 text-right">Remuneration</th>
              <th className="p-2 text-right">Profit Share</th>
              <th className="p-2 text-right font-bold text-accent">Total Credit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-app font-mono">
            {summary.allocations.map((a) => (
              <tr key={a.partnerId}>
                <td className="p-2 font-semibold text-fg font-sans">{a.partnerName}</td>
                <td className="p-2 text-right text-fg-muted">{formatPaise(a.capitalBalancePaise)}</td>
                <td className="p-2 text-right text-accent">{formatPaise(a.interestPaise)}</td>
                <td className="p-2 text-right text-accent">{formatPaise(a.remunerationPaise)}</td>
                <td className="p-2 text-right text-success">{formatPaise(a.profitSharePaise)}</td>
                <td className="p-2 text-right font-bold text-accent">{formatPaise(a.totalAllocationPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-2.5 bg-app border border-accent rounded text-xs text-accent">
        ℹ Clicking &ldquo;Post Allocation Vouchers&rdquo; creates balanced double-entry Journal vouchers in the ledger accounts, updating Current A/c balances to exactly match the Capital Accounts Note report.
      </div>
    </div>
  );
};
