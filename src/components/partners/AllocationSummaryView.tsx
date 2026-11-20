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
        <div className="p-3 bg-emerald-950/80 border border-emerald-500 text-emerald-200 rounded font-bold">
          ✓ Allocation journal vouchers successfully posted to SQLite books!
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-4 gap-3 bg-[#071326] p-3 rounded border border-slate-700 text-center font-mono">
        <div>
          <div className="text-[10px] text-slate-400 uppercase">Net Profit</div>
          <div className="font-bold text-white text-sm">{formatPaise(summary.netProfitPaise)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400 uppercase">Total Interest</div>
          <div className="font-bold text-amber-300 text-sm">-{formatPaise(summary.totalInterestPaise)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400 uppercase">Total Remuneration</div>
          <div className="font-bold text-amber-300 text-sm">-{formatPaise(summary.totalRemunerationPaise)}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-400 uppercase">Distributable Surplus</div>
          <div className="font-bold text-emerald-400 text-sm">{formatPaise(summary.remainingProfitPaise)}</div>
        </div>
      </div>

      {/* Allocation Grid */}
      <div className="border border-slate-700 rounded overflow-hidden">
        <table className="w-full text-left">
          <thead className="bg-slate-800 text-slate-300 font-bold border-b border-slate-700">
            <tr>
              <th className="p-2">Partner</th>
              <th className="p-2 text-right">Capital Base</th>
              <th className="p-2 text-right">Interest</th>
              <th className="p-2 text-right">Remuneration</th>
              <th className="p-2 text-right">Profit Share</th>
              <th className="p-2 text-right font-bold text-amber-300">Total Credit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-[#071326] font-mono">
            {summary.allocations.map((a) => (
              <tr key={a.partnerId}>
                <td className="p-2 font-semibold text-white font-sans">{a.partnerName}</td>
                <td className="p-2 text-right text-slate-300">{formatPaise(a.capitalBalancePaise)}</td>
                <td className="p-2 text-right text-amber-200">{formatPaise(a.interestPaise)}</td>
                <td className="p-2 text-right text-amber-200">{formatPaise(a.remunerationPaise)}</td>
                <td className="p-2 text-right text-emerald-300">{formatPaise(a.profitSharePaise)}</td>
                <td className="p-2 text-right font-bold text-amber-400">{formatPaise(a.totalAllocationPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-2.5 bg-blue-950/40 border border-blue-800/60 rounded text-[11px] text-blue-200">
        ℹ Clicking &ldquo;Post Allocation Vouchers&rdquo; creates balanced double-entry Journal vouchers in the ledger accounts, updating Current A/c balances to exactly match the Capital Accounts Note report.
      </div>
    </div>
  );
};
