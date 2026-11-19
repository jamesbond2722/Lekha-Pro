import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { ShieldCheck, ArrowUpRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardGstWidgetProps {
  gstOutputPaise: number;
  gstInputPaise: number;
  netGstPayablePaise: number;
  periodLabel: string;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardGstWidget: React.FC<DashboardGstWidgetProps> = ({
  gstOutputPaise,
  gstInputPaise,
  netGstPayablePaise,
  periodLabel,
  openTab
}) => {
  const handleClick = () => {
    openTab('gstSummary', 'GST Summary (GSTR-1 & 3B)');
  };

  const isLiability = netGstPayablePaise > 0;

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
      className="group cursor-pointer bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] hover:border-purple-400 focus:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
      title="Click or press Enter to view GST Summary in a new tab"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-purple-950 text-purple-400 border border-purple-800">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
                GST Liability
              </span>
              <span className="text-[10px] text-slate-400 font-mono ml-2">({periodLabel})</span>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-purple-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        {/* Big Net Figure */}
        <div className="mt-3">
          <span className="text-[10px] text-slate-400 font-mono uppercase tracking-wider">
            {isLiability ? 'Net Tax Payable (GSTR-3B)' : 'Input Tax Credit (ITC Carry Fwd)'}
          </span>
          <div className={`text-2xl font-black font-mono tracking-tight mt-0.5 ${
            isLiability ? 'text-amber-300' : 'text-emerald-300'
          }`}>
            {formatPaise(Math.abs(netGstPayablePaise))}
          </div>
        </div>

        {/* Output vs Input Breakdown */}
        <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-[#18314F] text-xs font-mono">
          <div className="bg-[#081726] p-2 rounded-lg border border-[#152E4A]">
            <span className="text-slate-400 text-[10px] uppercase">Output Tax (Sales)</span>
            <div className="text-white font-semibold mt-0.5">{formatPaise(gstOutputPaise)}</div>
          </div>
          <div className="bg-[#081726] p-2 rounded-lg border border-[#152E4A]">
            <span className="text-slate-400 text-[10px] uppercase">Input Tax (Purchases)</span>
            <div className="text-white font-semibold mt-0.5">{formatPaise(gstInputPaise)}</div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] text-purple-400 font-mono flex items-center justify-between">
        <span className="flex items-center gap-1">
          {isLiability ? (
            <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>{isLiability ? 'Tax payment due' : 'Excess ITC available'}</span>
        </span>
        <span>View GSTR-1 & 3B ↵</span>
      </div>
    </div>
  );
};
