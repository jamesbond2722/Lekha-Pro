import React from 'react';
import { StockItem } from '../../types';
import { Package, ArrowUpRight, AlertTriangle } from 'lucide-react';
import { AppView } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardLowStockProps {
  lowStockItems: StockItem[];
  hasStockItems: boolean;
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardLowStock: React.FC<DashboardLowStockProps> = ({
  lowStockItems,
  hasStockItems,
  openTab
}) => {
  const { tr, tm } = useTranslation();
  const handleClick = () => {
    openTab('stockSummary', 'Stock Summary');
  };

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
      title={tr('Click or press Enter to view Stock Summary')}
    >
      <div>
        <div className="flex items-center justify-between pb-2.5 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <Package className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-fg">
              {tr('Low stock items')}
            </span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-fg-muted group-hover:text-accent transition-colors" />
        </div>

        <div className="mt-3 divide-y divide-line">
          {!hasStockItems ? (
            <div className="py-6 text-center text-xs text-fg-muted">
              {tr('No stock items yet.')}
            </div>
          ) : lowStockItems.length === 0 ? (
            <div className="py-6 text-center text-xs text-success">
              {tr('No items below minimum stock level.')}
            </div>
          ) : (
            lowStockItems.map((item) => {
              const minLevel = item.minStockLevel ?? 10;
              const isCritical = item.currentQty <= 2;

              return (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-fg font-medium truncate max-w-[190px]">
                      {tm(item.name, item.localName)}
                    </div>
                    <div className="text-xs text-fg-muted">
                      HSN: {item.hsnCode} · Min: {minLevel} {tm(item.unitSymbol)}
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border border-line bg-app ${
                        isCritical ? 'text-danger' : 'text-warning'
                      }`}
                    >
                      {isCritical && <AlertTriangle className="w-3 h-3 text-danger" />}
                      {item.currentQty} {tm(item.unitSymbol)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-line text-xs text-accent flex items-center justify-between">
        <span>{tr('View Stock Summary')}</span>
        <span>Enter</span>
      </div>
    </div>
  );
};
