import React from 'react';
import { formatPaise } from '../../utils/formatters';
import { BarChart3, ArrowUpRight, TrendingUp, TrendingDown } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';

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
  const { tr } = useTranslation();
  const handleClick = () => {
    openTab('pnl', 'Profit and Loss');
  };

  const hasActivity = salesPaise > 0 || purchasesPaise > 0;
  const maxVal = Math.max(salesPaise, purchasesPaise, 1);
  const salesPct = salesPaise > 0 ? Math.max(Math.round((salesPaise / maxVal) * 100), 4) : 0;
  const purchasesPct =
    purchasesPaise > 0 ? Math.max(Math.round((purchasesPaise / maxVal) * 100), 4) : 0;
  const grossMarginPaise = salesPaise - purchasesPaise;
  const isPositiveMargin = grossMarginPaise >= 0;

  return (
    <div
      role="button"
      tabIndex={0}
      data-focus-item="true"
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className="group cursor-pointer bg-surface hover:bg-surface-subtle border border-line hover:border-accent shadow-sm hover:shadow-md focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent rounded-xl p-5 transition flex flex-col justify-between"
      title={tr('Click or press Enter to view Profit and Loss')}
    >
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <span className="text-sm font-semibold text-fg">{tr('Sales vs purchases')}</span>
              <span className="text-xs text-fg-muted ml-1.5">({periodLabel})</span>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-success font-medium flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" /> {tr('Sales')}
              </span>
              <span className="text-fg font-semibold tabular-nums">
                {formatPaise(salesPaise)}
              </span>
            </div>
            <div className="w-full bg-app h-3 rounded-full overflow-hidden border border-line">
              <div
                className="bg-accent h-full rounded-full transition-all duration-300"
                style={{ width: `${salesPct}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="text-fg-muted font-medium flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" /> {tr('Purchases')}
              </span>
              <span className="text-fg font-semibold tabular-nums">
                {formatPaise(purchasesPaise)}
              </span>
            </div>
            <div className="w-full bg-app h-3 rounded-full overflow-hidden border border-line">
              <div
                className="bg-fg-muted h-full rounded-full transition-all duration-300"
                style={{ width: `${purchasesPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-line text-xs flex flex-wrap items-center justify-between gap-2">
        <span className={`tabular-nums ${!hasActivity ? 'text-fg-muted' : isPositiveMargin ? 'text-success' : 'text-danger'}`}>
          {!hasActivity
            ? tr('No entries yet')
            : `${tr('Difference')}: ${isPositiveMargin ? '+' : ''}${formatPaise(grossMarginPaise)}`}
        </span>
        <span className="text-accent whitespace-nowrap shrink-0">{tr('View Profit and Loss')}</span>
      </div>
    </div>
  );
};
