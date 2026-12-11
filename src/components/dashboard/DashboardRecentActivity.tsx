import React from 'react';
import { Voucher } from '../../types';
import { AppView } from '../../context/AppContext';
import { FileText, ChevronRight } from 'lucide-react';
import { formatPaise } from '../../utils/formatters';
import { useTranslation } from '../../i18n/LanguageContext';

interface DashboardRecentActivityProps {
  vouchers: Voucher[];
  openTab: (view: AppView, customTitle?: string) => void;
}

export const DashboardRecentActivity: React.FC<DashboardRecentActivityProps> = ({
  vouchers,
  openTab
}) => {
  const { tr, tm } = useTranslation();
  const recentVouchers = [...vouchers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  const handleOpenDayBook = () => {
    openTab('daybook', 'Day Book');
  };

  return (
    <div
      className="bg-surface border border-line rounded-xl shadow-sm p-5 flex flex-col justify-between"
      role="region"
      aria-label="Recent entries"
    >
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div className="flex items-center space-x-2">
            <span className="p-1.5 rounded-lg bg-accent-soft text-accent">
              <FileText className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold text-fg">
              {tr('Recent entries')}
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenDayBook}
            tabIndex={0}
      data-focus-item="true"
            className="text-xs text-accent hover:underline focus:outline-none focus:ring-1 focus:ring-accent rounded px-1"
          >
            {tr('View Day Book')}
          </button>
        </div>

        <div className="mt-3 divide-y divide-line">
          {recentVouchers.length === 0 ? (
            <div className="py-6 text-center text-xs text-fg-muted">
              {tr('No entries yet. Press F8 to record your first sale.')}
            </div>
          ) : (
            recentVouchers.map((vch) => {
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
                  className="py-2.5 flex items-center justify-between text-xs hover:bg-app px-2 rounded-lg transition cursor-pointer focus:outline-none focus:bg-app"
                >
                  <div className="flex items-center space-x-3 min-w-0 pr-2">
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-app text-fg border border-line shrink-0">
                      {tr(vch.voucherType)}
                    </span>
                    <div className="truncate">
                      <span className="font-medium text-fg truncate">
                        {tm(vch.partyName || vch.entries[0]?.ledgerName || '')}
                      </span>
                      <span className="text-xs text-fg-muted ml-2">
                        {vch.voucherNumber}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 shrink-0 tabular-nums">
                    <span className="text-fg font-semibold">
                      {formatPaise(amount)}
                    </span>
                    <span className="text-fg-muted text-xs hidden sm:inline">
                      {vch.date}
                    </span>
                    <ChevronRight className="w-4 h-4 text-fg-muted" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="mt-4 pt-2.5 border-t border-line text-xs text-fg-muted flex items-center justify-between">
        <span>{tr('Total vouchers')}: {vouchers.length}</span>
        <button
          type="button"
          onClick={handleOpenDayBook}
          className="text-accent hover:underline"
        >
          {tr('Open Day Book')}
        </button>
      </div>
    </div>
  );
};
