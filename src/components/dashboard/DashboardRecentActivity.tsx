import React from 'react';
import { Voucher } from '../../types';
import { AppView } from '../../context/AppContext';
import { FileText, ChevronRight } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';

interface DashboardRecentActivityProps {
  vouchers: Voucher[];
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardRecentActivity: React.FC<DashboardRecentActivityProps> = ({
  vouchers,
  openTab
}) => {
  const recentVouchers = [...vouchers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const handleOpenDayBook = () => {
    openTab('daybook', 'Day Book');
  };

  return (
    <div 
      className="bg-[#0D2137] border border-[#1F4166] rounded-2xl p-5 shadow-sm flex flex-col justify-between"
      role="region"
      aria-label="Recent Transactions"
    >
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-[#F7B500]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Recent Transactions Feed
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenDayBook}
            tabIndex={0}
            className="text-xs text-[#F7B500] hover:underline font-mono focus:outline-none focus:ring-1 focus:ring-amber-400 rounded px-1"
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

            const amount = vch.totalAmountPaise || vch.entries[0]?.amountPaise || 0;

            return (
              <div
                key={vch.id}
                role="button"
                tabIndex={0}
                onClick={handleOpenDayBook}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleOpenDayBook();
                }}
                className="py-2.5 flex items-center justify-between text-xs hover:bg-[#122A46] px-2 rounded-lg transition cursor-pointer focus:outline-none focus:bg-[#122A46]"
              >
                <div className="flex items-center space-x-3 min-w-0 pr-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase shrink-0 ${badge}`}>
                    {vch.voucherType}
                  </span>
                  <div className="truncate">
                    <span className="font-semibold text-white truncate">
                      {vch.partyName || vch.entries[0]?.ledgerName}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono ml-2">
                      ({vch.voucherNumber})
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0">
                  <span className="text-white font-mono font-semibold">
                    {formatPaise(amount)}
                  </span>
                  <span className="text-slate-400 font-mono text-[11px] hidden sm:inline">
                    {vch.date}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] text-slate-400 font-mono flex items-center justify-between">
        <span>Recorded vouchers: {vouchers.length}</span>
        <button
          type="button"
          onClick={handleOpenDayBook}
          className="text-[#F7B500] hover:underline"
        >
          Open Day Book ↵
        </button>
      </div>
    </div>
  );
};
