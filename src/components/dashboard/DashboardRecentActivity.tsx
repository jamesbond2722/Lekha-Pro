import React from 'react';
import { Voucher } from '../../types';
import { AppView } from '../../context/AppContext';
import { FileText, ChevronRight } from 'lucide-react';

interface DashboardRecentActivityProps {
  vouchers: Voucher[];
  setActiveView: (view: AppView) => void;
}

export const DashboardRecentActivity: React.FC<DashboardRecentActivityProps> = ({
  vouchers,
  setActiveView
}) => {
  const recentVouchers = [...vouchers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <div className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-5 shadow-sm">
      <div className="flex items-center justify-between pb-3 border-b border-[#183454]">
        <div className="flex items-center space-x-2">
          <FileText className="w-4 h-4 text-[#F7B500]" />
          <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
            Recent Transactions Feed
          </span>
        </div>
        <button
          onClick={() => setActiveView('daybook')}
          className="text-xs text-[#F7B500] hover:underline font-mono"
        >
          View Day Book (D) →
        </button>
      </div>

      <div className="mt-3 divide-y divide-[#18314F]">
        {recentVouchers.map((vch) => {
          let badge = 'bg-slate-800 text-slate-300';
          if (vch.voucherType === 'Sales') badge = 'bg-emerald-950 text-emerald-300 border border-emerald-800';
          if (vch.voucherType === 'Purchase') badge = 'bg-orange-950 text-orange-300 border border-orange-800';
          if (vch.voucherType === 'Receipt') badge = 'bg-teal-950 text-teal-300 border border-teal-800';
          if (vch.voucherType === 'Payment') badge = 'bg-rose-950 text-rose-300 border border-rose-800';
          if (vch.voucherType === 'Contra') badge = 'bg-sky-950 text-sky-300 border border-sky-800';

          return (
            <div key={vch.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-[#122A46] px-2 rounded-lg transition">
              <div className="flex items-center space-x-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${badge}`}>
                  {vch.voucherType}
                </span>
                <div>
                  <span className="font-semibold text-white">{vch.partyName || vch.entries[0]?.ledgerName}</span>
                  <span className="text-[11px] text-slate-400 font-mono ml-2">({vch.voucherNumber})</span>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                <span className="text-slate-400 font-mono text-[11px]">
                  {vch.date}
                </span>
                <button
                  onClick={() => setActiveView('daybook')}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
