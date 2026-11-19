import React from 'react';
import { StockItem } from '../../types';
import { Package, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { AppView } from '../../context/AppContext';

interface DashboardLowStockProps {
  lowStockItems: StockItem[];
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardLowStock: React.FC<DashboardLowStockProps> = ({
  lowStockItems,
  openTab
}) => {
  const handleClick = () => {
    openTab('stockSummary', 'Stock Summary');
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
      className="group cursor-pointer bg-[#0D2137] hover:bg-[#122A46] border border-[#1F4166] hover:border-amber-400 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/50 rounded-2xl p-5 shadow-sm transition flex flex-col justify-between"
      title="Click or press Enter to view Stock Summary in a new tab"
    >
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-[#183454]">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-lg bg-amber-950 text-amber-400 border border-amber-800">
              <Package className="w-4 h-4" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-200 font-mono">
              Low Stock Alerts
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        {/* Low Stock Items List */}
        <div className="mt-3 divide-y divide-[#152E4A]">
          {lowStockItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-emerald-400 font-mono flex items-center justify-center gap-1.5">
              <span>✓ All inventory items well-stocked!</span>
            </div>
          ) : (
            lowStockItems.map((item) => {
              const minLevel = item.minStockLevel ?? 10;
              const isCritical = item.currentQty <= 2;

              return (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between text-xs font-mono"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-white font-medium truncate max-w-[190px]">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      HSN: {item.hsnCode} • Min: {minLevel} {item.unitSymbol}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${
                        isCritical
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : 'bg-amber-950 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {isCritical && <AlertTriangle className="w-3 h-3 text-rose-400" />}
                      {item.currentQty} {item.unitSymbol}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-[#183454] text-[11px] text-amber-400 font-mono flex items-center justify-between">
        <span>View Inventory Summary</span>
        <span>↵ Enter</span>
      </div>
    </div>
  );
};
