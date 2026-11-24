import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  DashboardPeriod, 
  getReferenceDate, 
  calculateDashboardMetrics 
} from './dashboardUtils';
import { DashboardPeriodSelector } from './DashboardPeriodSelector';
import { DashboardQuickActions } from './DashboardQuickActions';
import { DashboardCashBankWidget } from './DashboardCashBankWidget';
import { DashboardReceivablesPayables } from './DashboardReceivablesPayables';
import { DashboardGstWidget } from './DashboardGstWidget';
import { DashboardSalesPurchasesChart } from './DashboardSalesPurchasesChart';
import { DashboardTopParties } from './DashboardTopParties';
import { DashboardLowStock } from './DashboardLowStock';
import { DashboardRecentActivity } from './DashboardRecentActivity';
import { Building2, Calendar, Keyboard } from 'lucide-react';

export const DashboardView: React.FC = () => {
  const {
    activeCompany,
    vouchers,
    stockItems,
    ledgers,
    currentDate,
    openVoucherModal,
    openTab,
    setIsShortcutsModalOpen
  } = useApp();

  // Period filter state: default to 'month'
  const [period, setPeriod] = useState<DashboardPeriod>('month');

  // Compute effective reference date and metrics
  const refDate = useMemo(() => {
    return getReferenceDate(currentDate, vouchers);
  }, [currentDate, vouchers]);

  const metrics = useMemo(() => {
    return calculateDashboardMetrics(ledgers, vouchers, stockItems, period, refDate);
  }, [ledgers, vouchers, stockItems, period, refDate]);

  // One financial year, taken from the open company. Never a guessed year.
  const fyLabel = useMemo(() => {
    const start = activeCompany?.financialYearStart;
    const end = activeCompany?.financialYearEnd;
    if (!start || !end) return null;
    return `FY ${start.slice(0, 4)}-${end.slice(2, 4)}`;
  }, [activeCompany?.financialYearStart, activeCompany?.financialYearEnd]);

  const periodLabels: Record<DashboardPeriod, string> = {
    month: 'This Month',
    quarter: 'This Quarter',
    fy: fyLabel || 'This Financial Year',
    all: 'All Time'
  };

  const bankAndCashLedgers = useMemo(() => {
    return ledgers.filter((l) => l.isBankOrCash);
  }, [ledgers]);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6 bg-[#0A192F] text-slate-100 select-none">
      {/* 1. Dashboard Header & Period Selector */}
      <div className="bg-gradient-to-r from-[#0F2643] via-[#143254] to-[#0D2038] border border-[#21436B] rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          {activeCompany?.name && (
            <div className="flex items-center space-x-1.5 text-xs font-mono bg-[#091A2E] text-emerald-300 border border-emerald-800/80 px-2.5 py-0.5 rounded-full w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              <span className="font-semibold">{activeCompany.name}</span>
            </div>
          )}

          {(activeCompany?.gstin || fyLabel) && (
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Building2 className="w-4 h-4 text-slate-400 hidden sm:inline" />
              {activeCompany?.gstin && (
                <span className="text-xs text-slate-300 font-mono">
                  GSTIN: <span className="text-white font-bold">{activeCompany.gstin}</span>
                </span>
              )}
              {activeCompany?.gstin && fyLabel && <span className="text-slate-500">•</span>}
              {fyLabel && (
                <span className="text-xs text-slate-400 font-mono">{fyLabel}</span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Period Selector */}
          <DashboardPeriodSelector period={period} setPeriod={setPeriod} />

          {/* Shortcuts Help */}
          <button
            type="button"
            onClick={() => setIsShortcutsModalOpen(true)}
            tabIndex={0}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-xl border border-[#23456C] bg-[#0E2034] text-xs font-mono text-slate-300 hover:text-white hover:bg-[#153150] transition focus:outline-none focus:ring-2 focus:ring-amber-400"
            title="Open Keyboard Shortcuts (Alt+S or ?)"
          >
            <Keyboard className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Shortcuts</span>
            <kbd className="text-xs bg-[#091524] px-1 py-0.5 rounded border border-[#1A3756]">?</kbd>
          </button>
        </div>
      </div>

      {/* 2. Quick Actions Cards (g) */}
      <DashboardQuickActions openVoucherModal={openVoucherModal} />

      {/* 3. Primary Metrics Grid (a, b, f) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* (a) Cash & Bank Balances */}
        <DashboardCashBankWidget
          totalLiquidPaise={metrics.totalLiquidPaise}
          bankAndCashLedgers={bankAndCashLedgers}
          openTab={openTab}
        />

        {/* (b) Receivables & Payables with Oldest Overdue Hint */}
        <DashboardReceivablesPayables
          receivablesPaise={metrics.receivablesPaise}
          payablesPaise={metrics.payablesPaise}
          oldestOverdueHint={metrics.oldestOverdueHint}
          openTab={openTab}
        />

        {/* (f) GST Liability Widget */}
        <DashboardGstWidget
          gstOutputPaise={metrics.periodGstOutputPaise}
          gstInputPaise={metrics.periodGstInputPaise}
          netGstPayablePaise={metrics.netGstPayablePaise}
          periodLabel={periodLabels[period]}
          openTab={openTab}
        />
      </div>

      {/* 4. Analytics & Positions (c, d) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* (c) Sales vs Purchases Bar Chart */}
        <DashboardSalesPurchasesChart
          salesPaise={metrics.periodSalesPaise}
          purchasesPaise={metrics.periodPurchasesPaise}
          periodLabel={periodLabels[period]}
          openTab={openTab}
        />

        {/* (d) Top 5 Debtors & Top 5 Creditors */}
        <DashboardTopParties
          topDebtors={metrics.topDebtors}
          topCreditors={metrics.topCreditors}
          openTab={openTab}
        />
      </div>

      {/* 5. Inventory Alerts & Recent Activity (e, activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* (e) Low Stock Alerts */}
        <DashboardLowStock
          lowStockItems={metrics.lowStockItems}
          openTab={openTab}
        />

        {/* Recent Transactions Feed */}
        <DashboardRecentActivity
          vouchers={vouchers}
          openTab={openTab}
        />
      </div>
    </div>
  );
};
