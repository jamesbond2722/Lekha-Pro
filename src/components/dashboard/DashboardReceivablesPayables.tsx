import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { Scale, ArrowUpRight, Clock, ArrowDownRight } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardReceivablesPayablesProps {
  receivablesPaise: number;
  payablesPaise: number;
  oldestOverdueHint: string;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardReceivablesPayables: React.FC<DashboardReceivablesPayablesProps> = ({
  receivablesPaise,
  payablesPaise,
  oldestOverdueHint,
  openTab
}) => {
  const handleClick = () => {
    openTab('trialBalance', 'Outstanding / Trial Balance');
  };

  const netPositionPaise = receivablesPaise - payablesPaise;
  const isNetPositive = netPositionPaise >= 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className="group cursor-pointer bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] hover:border-amber-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
      title="Click or press Enter to view Receivables & Payables in a new tab"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-amber-950 text-amber-400 border border-amber-800">
              <Scale className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Receivables & Payables
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        {/* 2-column numbers: Debtors vs Creditors */}
        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="bg-[#081726] p-2.5 rounded-xl border border-[#152E4A]">
            <div className="flex items-center space-x-1 text-emerald-400 text-[10px] font-mono uppercase font-bold">
              <ArrowDownRight className="w-3 h-3" />
              <span>Receivables (To Receive)</span>
            </div>
            <div className="text-lg font-black text-emerald-300 font-mono tracking-tight mt-1">
              {formatPaise(receivablesPaise)}
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5">From Customers</div>
          </div>

          <div className="bg-[#081726] p-2.5 rounded-xl border border-[#152E4A]">
            <div className="flex items-center space-x-1 text-rose-400 text-[10px] font-mono uppercase font-bold">
              <ArrowUpRight className="w-3 h-3" />
              <span>Payables (To Pay)</span>
            </div>
            <div className="text-lg font-black text-rose-300 font-mono tracking-tight mt-1">
              {formatPaise(payablesPaise)}
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5">To Suppliers</div>
          </div>
        </div>

        {/* Oldest Overdue Hint */}
        <div className="mt-3 flex items-center space-x-1.5 px-2.5 py-1.5 bg-[#091A2E] rounded-lg border border-[#1A385C] text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate text-[11px] text-amber-200/90 font-medium">
            {oldestOverdueHint}
          </span>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] font-mono flex items-center justify-between">
        <span className={isNetPositive ? 'text-emerald-400' : 'text-rose-400'}>
          Net: {isNetPositive ? '+' : ''}{formatPaise(netPositionPaise)}
        </span>
        <span className="text-amber-400">View Ledgers ↵</span>
      </div>
    </div>
  );
};
