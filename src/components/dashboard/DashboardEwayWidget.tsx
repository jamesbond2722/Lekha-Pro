import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Truck } from 'lucide-react';
import type { AppView } from '../../context/AppContext';
import type { Voucher } from '../../types';
import { summarizeDashboardEwayAlerts } from '../../shared/ewayExpiryTracker';

interface DashboardEwayWidgetProps {
  vouchers: Voucher[];
  openTab: (view: AppView, customTitle?: string) => void;
  nowIso?: string;
}

export const DashboardEwayWidget: React.FC<DashboardEwayWidgetProps> = ({ vouchers, openTab, nowIso }) => {
  const summary = useMemo(() => summarizeDashboardEwayAlerts(vouchers, nowIso), [vouchers, nowIso]);

  if (summary.activeCount === 0 && summary.expiringSoonCount === 0 && summary.expiredCount === 0) {
    return null;
  }

  const handleOpen = () => openTab('ewayCenter', 'E-Way Bill Center');

  return (
    <div
      role="button"
      tabIndex={0}
      data-testid="dashboard-eway-widget"
      data-widget-state={summary.widgetState}
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      className="cursor-pointer bg-surface hover:bg-surface-subtle border border-line hover:border-accent rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition focus:outline-none focus:ring-2 focus:ring-accent"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className={`p-2 rounded-lg shrink-0 ${
            summary.widgetState === 'expired'
              ? 'bg-danger/10 text-danger'
              : summary.widgetState === 'soon'
                ? 'bg-warning/15 text-warning'
                : 'bg-success/10 text-success'
          }`}
        >
          {summary.widgetState === 'expired' ? (
            <AlertTriangle className="w-4 h-4" />
          ) : summary.widgetState === 'soon' ? (
            <Clock className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
        </span>
        <div className="min-w-0">
          <div className="text-xs font-bold text-fg flex items-center gap-1.5">
            <Truck className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>E-Way Bill Validity Tracker (IST)</span>
          </div>
          <div className="text-xs text-fg-secondary mt-0.5 truncate">
            {summary.widgetState === 'none'
              ? `${summary.activeCount} active E-Way Bill(s) — all within validity.`
              : summary.urgentItems
                  .slice(0, 2)
                  .map((u) => `${u.voucherNumber} (${u.reminderLabel})`)
                  .join(' · ')}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs font-semibold shrink-0">
        {summary.expiredCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-danger/10 text-danger">
            {summary.expiredCount} Expired
          </span>
        )}
        {summary.expiringSoonCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-warning/15 text-warning">
            {summary.expiringSoonCount} Expiring soon
          </span>
        )}
        <span className="text-accent">Open E-Way Center →</span>
      </div>
    </div>
  );
};
