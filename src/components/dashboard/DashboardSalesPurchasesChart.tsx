import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { BarChart3, ArrowUpRight, TrendingUp, TrendingDown } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardSalesPurchasesChartProps {
  salesPaise: number;
  purchasesPaise: number;
  periodLabel: string;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardSalesPurchasesChart: React.FC<DashboardSalesPurchasesChartProps> = ({
  salesPaise,
  purchasesPaise,
  periodLabel,
  openTab
}) => {
  const handleClick = () => {
    openTab('pnl', 'Profit & Loss A/c');
  };

  const maxVal = Math.max(salesPaise, purchasesPaise, 1);
  const salesPct = Math.round((salesPaise / maxVal) * 100);
  const purchasesPct = Math.round((purchasesPaise / maxVal) * 100);
  const grossMarginPaise = salesPaise - purchasesPaise;
  const isPositiveMargin = grossMarginPaise >= 0;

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
      className="group cursor-pointer bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] hover:border-emerald-400 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
      title="Click or press Enter to view Profit & Loss in a new tab"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-emerald-950 text-emerald-400 border border-emerald-800">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
                Sales vs Purchases
              </span>
              <span className="text-[10px] text-slate-400 font-mono ml-2">({periodLabel})</span>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        {/* Small Responsive Bar Chart (Pure SVG) */}
        <div className="mt-4 space-y-3">
          {/* Sales Bar */}
          <div>
            <div className="flex justify-between items-center text-xs font-mono mb-1">
              <span className="text-emerald-300 font-semibold flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> Sales
              </span>
              <span className="text-white font-bold">{formatPaise(salesPaise)}</span>
            </div>
            <div className="w-full bg-[#081726] h-4 rounded-full overflow-hidden p-0.5 border border-[#1A385C]">
              <div
                className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${Math.max(salesPct, 4)}%` }}
              />
            </div>
          </div>

          {/* Purchases Bar */}
          <div>
            <div className="flex justify-between items-center text-xs font-mono mb-1">
              <span className="text-orange-300 font-semibold flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" /> Purchases
              </span>
              <span className="text-white font-bold">{formatPaise(purchasesPaise)}</span>
            </div>
            <div className="w-full bg-[#081726] h-4 rounded-full overflow-hidden p-0.5 border border-[#1A385C]">
              <div
                className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${Math.max(purchasesPct, 4)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] font-mono flex items-center justify-between">
        <span className={isPositiveMargin ? 'text-emerald-400' : 'text-rose-400'}>
          Gross Margin: {isPositiveMargin ? '+' : ''}{formatPaise(grossMarginPaise)}
        </span>
        <span className="text-emerald-400">View P&L ↵</span>
      </div>
    </div>
  );
};
