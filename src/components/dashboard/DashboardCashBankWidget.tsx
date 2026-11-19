import React from 'react';
import { Ledger } from '../../types';
import { formatPaise } from '../../utils/formatters';
import { Landmark, ArrowUpRight } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardCashBankWidgetProps {
  totalLiquidPaise: number;
  bankAndCashLedgers: Ledger[];
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardCashBankWidget: React.FC<DashboardCashBankWidgetProps> = ({
  totalLiquidPaise,
  bankAndCashLedgers,
  openTab
}) => {
  const handleClick = () => {
    openTab('trialBalance', 'Trial Balance');
  };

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
      className="group cursor-pointer bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] hover:border-sky-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
      title="Click or press Enter to view Trial Balance in a new tab"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-sky-950 text-sky-400 border border-sky-800">
              <Landmark className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Cash & Bank Balances
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        <div className="mt-3">
          <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">
            Total Liquid Funds
          </span>
          <div className="text-2xl font-black text-sky-300 font-mono tracking-tight mt-0.5">
            {formatPaise(totalLiquidPaise)}
          </div>
        </div>

        {/* Individual Accounts */}
        <div className="mt-3 space-y-1.5 pt-2 border-t border-[#18314F]">
          {bankAndCashLedgers.slice(0, 3).map((l) => (
            <div key={l.id} className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 truncate max-w-[170px]">{l.name}</span>
              <span className="text-slate-200 font-semibold">{formatPaise(l.openingBalancePaise)}</span>
            </div>
          ))}
          {bankAndCashLedgers.length > 3 && (
            <div className="text-[11px] text-sky-400/80 font-mono italic">
              +{bankAndCashLedgers.length - 3} more accounts...
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] text-sky-400 font-mono flex items-center justify-between">
        <span>View Balance Sheet / TB</span>
        <span>↵ Enter</span>
      </div>
    </div>
  );
};
