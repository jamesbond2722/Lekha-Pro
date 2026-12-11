import React, { useState, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useDashboardKeyboardNav } from '../../hooks/useDashboardKeyboardNav';
import {
  DashboardPeriod,
  getReferenceDate,
  calculateDashboardMetrics,
} from './dashboardUtils';
import { DashboardPeriodSelector } from './DashboardPeriodSelector';
import { DashboardQuickActions } from './DashboardQuickActions';
import { DashboardCashBankWidget } from './DashboardCashBankWidget';
import { DashboardReceivablesPayables } from './DashboardReceivablesPayables';
import { DashboardGstWidget } from './DashboardGstWidget';
import { DashboardEwayWidget } from './DashboardEwayWidget';
import { DashboardSalesPurchasesChart } from './DashboardSalesPurchasesChart';
import { MonthlyChart } from '../common/charts/MonthlyChart';
import { buildSalesVsPurchasesMonthlyChart } from '../../shared/monthlyChartBuilders';
import { DashboardTopParties } from './DashboardTopParties';
import { DashboardLowStock } from './DashboardLowStock';
import { DashboardRecentActivity } from './DashboardRecentActivity';
import { DashboardGettingStarted } from './DashboardGettingStarted';
import { RecurringVouchersModal } from '../vouchers/RecurringVouchersModal';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';
import { Building2 } from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { getCompanyDisplayName } from '../../utils/companyDisplay';

export const DashboardView: React.FC = () => {
  const { t, tr } = useTranslation();
  const {
    activeCompany,
    activeTab,
    vouchers,
    stockItems,
    ledgers,
    currentDate,
    openVoucherModal,
    openTab,
  } = useApp();

  const { registry } = useEntityRegistry();
  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const [isRecurringOpen, setIsRecurringOpen] = useState(false);
  const [hideGuide, setHideGuide] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useDashboardKeyboardNav(containerRef, true, activeTab?.id);

  const refDate = useMemo(() => getReferenceDate(currentDate, vouchers), [currentDate, vouchers]);
  const monthlySalesPurchases = useMemo(() => buildSalesVsPurchasesMonthlyChart(vouchers), [vouchers]);
  const metrics = useMemo(
    () => calculateDashboardMetrics(ledgers, vouchers, stockItems, period, refDate),
    [ledgers, vouchers, stockItems, period, refDate],
  );

  const fyLabel = useMemo(() => {
    const start = activeCompany?.financialYearStart;
    const end = activeCompany?.financialYearEnd;
    if (!start || !end) return null;
    return `FY ${start.slice(0, 4)}-${end.slice(2, 4)}`;
  }, [activeCompany?.financialYearStart, activeCompany?.financialYearEnd]);

  const entityLabel = useMemo(() => {
    const type = activeCompany?.entityType;
    if (!type) return null;
    return registry?.[type]?.label || type.replace(/_/g, ' ');
  }, [activeCompany?.entityType, registry]);

  const periodLabels: Record<DashboardPeriod, string> = {
    month: t('dashThisMonth'),
    quarter: t('dashThisQuarter'),
    fy: fyLabel || t('dashThisFy'),
    all: t('dashAllTime'),
  };

  const bankAndCashLedgers = useMemo(() => ledgers.filter((l) => l.isBankOrCash), [ledgers]);
  const cashLedgerId = useMemo(
    () => bankAndCashLedgers.find((l) => /cash/i.test(l.name))?.id,
    [bankAndCashLedgers],
  );

  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4 bg-app text-fg select-none focus:outline-none"
    >
      {/* 1. Company Header & Period Focus Zone */}
      <div className="bg-surface border border-line rounded-lg px-4 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-sm min-w-0">
          <span className="p-1.5 rounded-md bg-accent-soft text-accent shrink-0">
            <Building2 className="w-4 h-4" />
          </span>
          {activeCompany?.name && (
            <span className="font-semibold text-fg truncate">{getCompanyDisplayName(activeCompany)}</span>
          )}
          {entityLabel && (
            <>
              <span className="text-fg-muted">·</span>
              <span className="text-fg-secondary">{entityLabel}</span>
            </>
          )}
          {fyLabel && (
            <>
              <span className="text-fg-muted">·</span>
              <span className="text-fg-secondary lp-num">{fyLabel}</span>
            </>
          )}
          {activeCompany?.gstin && (
            <>
              <span className="text-fg-muted">·</span>
              <span className="text-fg-secondary lp-num">
                GSTIN: <span className="text-fg font-medium">{activeCompany.gstin}</span>
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <DashboardPeriodSelector period={period} setPeriod={setPeriod} />
        </div>
      </div>

      {vouchers.length === 0 && !hideGuide && (
        <DashboardGettingStarted
          onOpenView={(view, title) => openTab(view, title)}
          onOpenVoucher={(type) => openVoucherModal(type)}
          onDismiss={() => setHideGuide(true)}
        />
      )}

      {/* 2. Quick Actions Focus Zone */}
      <div data-focus-zone="quick-actions">
        <DashboardQuickActions
          openVoucherModal={openVoucherModal}
          cashLedgerId={cashLedgerId}
          onOpenRecurring={() => setIsRecurringOpen(true)}
        />
      </div>

      <DashboardEwayWidget vouchers={vouchers} openTab={openTab} />

      {/* 3. Financial Summary Cards Focus Zone */}
      <div className="space-y-2.5" data-focus-zone="summary-cards">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-fg">{t('dashFinancialOverview')}</h2>
            <p className="text-xs text-fg-muted">{t('dashBalancesSnapshot')} {periodLabels[period]}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-stretch">
          <DashboardCashBankWidget
            totalLiquidPaise={metrics.totalLiquidPaise}
            bankAndCashLedgers={bankAndCashLedgers}
            ledgerBalances={metrics.ledgerBalances}
            openTab={openTab}
          />
          <DashboardReceivablesPayables
            receivablesPaise={metrics.receivablesPaise}
            payablesPaise={metrics.payablesPaise}
            oldestOverdueHint={metrics.oldestOverdueHint}
            openTab={openTab}
          />
          <DashboardGstWidget
            gstOutputPaise={metrics.periodGstOutputPaise}
            gstInputPaise={metrics.periodGstInputPaise}
            netGstPayablePaise={metrics.netGstPayablePaise}
            periodLabel={periodLabels[period]}
            openTab={openTab}
          />
          <DashboardSalesPurchasesChart
            salesPaise={metrics.periodSalesPaise}
            purchasesPaise={metrics.periodPurchasesPaise}
            periodLabel={periodLabels[period]}
            openTab={openTab}
          />
        </div>
      </div>

      {/* 4. Party, Stock & Recent Activity Focus Zone */}
      <div className="space-y-2.5" data-focus-zone="activity-lists">
        <div>
          <h2 className="text-sm font-semibold text-fg">{t('dashPartiesStockTitle')}</h2>
          <p className="text-xs text-fg-muted">{t('dashPartiesStockDesc')}</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-stretch">
          <DashboardTopParties
            topDebtors={metrics.topDebtors}
            topCreditors={metrics.topCreditors}
            openTab={openTab}
          />
          <DashboardLowStock
            lowStockItems={metrics.lowStockItems}
            hasStockItems={stockItems.length > 0}
            openTab={openTab}
          />
          {monthlySalesPurchases.length > 0 && (
            <MonthlyChart
              title={tr('Monthly Sales vs Purchases')}
              data={monthlySalesPurchases}
              debitLabel={tr('Sales')}
              creditLabel={tr('Purchases')}
              showClosingLine={false}
              height={265}
              fileNamePrefix="Dashboard_Sales_vs_Purchases"
              onSelectMonth={() => openTab('pnl', 'Profit and Loss')}
            />
          )}
        </div>
        <DashboardRecentActivity vouchers={vouchers} openTab={openTab} />
      </div>

      <RecurringVouchersModal isOpen={isRecurringOpen} onClose={() => setIsRecurringOpen(false)} />
    </div>
  );
};
