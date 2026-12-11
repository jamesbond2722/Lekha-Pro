import React, { useEffect, useState } from 'react';
import { CommandPaletteModal } from '../common/CommandPaletteModal';
import type { AppView } from '../../types';
import { GatewayMenu } from './GatewayMenu';
import { OutOfScopeView } from './OutOfScopeView';
import { isViewEnabled } from '../../config/releaseScope';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { DashboardView } from '../dashboard/DashboardView';
import { VoucherView } from '../vouchers/VoucherView';
import { DayBookView } from '../reports/DayBookView';
import { LedgerStatementView } from '../reports/LedgerStatementView';
import { LedgerMonthlySummaryView } from '../reports/LedgerMonthlySummaryView';
import { PartyItemAnalysisView } from '../reports/PartyItemAnalysisView';
import { MovementAnalysisView } from '../reports/MovementAnalysisView';
import { TrialBalanceView } from '../reports/TrialBalanceView';
import { ProfitAndLossView } from '../reports/ProfitAndLossView';
import { BalanceSheetView } from '../reports/BalanceSheetView';
import { YearEndPackView } from '../reports/YearEndPackView';
import { ProposedEntriesView } from '../proposals/ProposedEntriesView';
import { ReconciliationWorkbenchView } from '../proposals/ReconciliationWorkbenchView';
import { RatioAndCashFlowView } from '../reports/RatioAndCashFlowView';
import { ExceptionReportsView } from '../reports/ExceptionReportsView';
import { StockSummaryView } from '../reports/StockSummaryView';
import { BillsOutstandingView } from '../reports/BillsOutstandingView';
import { GstSummaryView } from '../reports/GstSummaryView';
import { MastersView } from '../masters/MastersView';
import { PartnersView } from '../partners/PartnersView';
import { PartnersCapitalNote } from '../reports/PartnersCapitalNote';
import { TallyMigrationView } from '../utilities/TallyMigrationView';
import { PluginsView } from '../plugins/PluginsView';
import { SettingsHubView } from '../settings/SettingsHubView';
import { EditLogView } from '../audit/EditLogView';
import { YearEndClosingWizard } from '../modals/YearEndClosingWizard';
import { UniversalReportView } from '../reports/UniversalReportView';
import { SystemCheckView } from '../utilities/SystemCheckView';
import { BankingBrsView } from '../banking/BankingBrsView';
import { GstHubView } from '../gst/GstHubView';
import { EinvoiceCenterView } from '../gst/EinvoiceCenterView';
import { EwayCenterView } from '../gst/EwayCenterView';
import { TaxCenterView } from '../tax/TaxCenterView';
import { BackupRestoreView } from '../utilities/BackupRestoreView';
import { ComplianceCalendarView } from '../compliance/ComplianceCalendarView';
import { AdvancedInventoryView } from '../inventory/AdvancedInventoryView';
import { StockHubView } from '../hub/StockHubView';
import { SalesHubView } from '../hub/SalesHubView';
import { PurchaseHubView } from '../hub/PurchaseHubView';
import { AccountsHubView } from '../hub/AccountsHubView';
import { TaxHubView } from '../hub/TaxHubView';
import { DataHubView } from '../hub/DataHubView';
import { TrustSchoolView } from '../institution/TrustSchoolView';
import { ScanBillView } from '../scan/ScanBillView';
import { VoiceAssistantView } from '../voice/VoiceAssistantView';
import { FixedAssetScheduleContainer } from '../fixedAssets/FixedAssetScheduleContainer';
import { StatutoryUpdatesContainer } from '../statutory/StatutoryUpdatesContainer';
import { BlockedItcRegisterContainer } from '../gst/BlockedItcRegisterContainer';

interface GatewayViewRouterProps {
  activeView: string;
  isDashboardHome: boolean;
  onResetToHome: () => void;
}

/**
 * Extracted from GatewayLayout.tsx (F8.1) and wrapped in per-tab ErrorBoundary
 * (F4.1) so a display error in one screen never crashes other tabs.
 */
export const GatewayViewRouter: React.FC<GatewayViewRouterProps> = ({
  activeView,
  isDashboardHome,
  onResetToHome,
}) => {
  const typedView = activeView as AppView;
  if (!isViewEnabled(typedView)) {
    return <OutOfScopeView view={typedView} />;
  }

  const renderInner = () => {
    switch (activeView) {
      case 'dashboard':
        return isDashboardHome ? (
          <DashboardView />
        ) : (
          <div className="flex-1 overflow-auto p-4 flex justify-center items-start">
            <GatewayMenu />
          </div>
        );
      case 'systemCheck':
        return <SystemCheckView />;
      case 'vouchers':
        return <VoucherView />;
      case 'daybook':
        return <DayBookView />;
      case 'ledgerStatement':
        return <LedgerStatementView />;
      case 'ledgerMonthlySummary':
        return <LedgerMonthlySummaryView />;
      case 'partyItemAnalysis':
        return <PartyItemAnalysisView />;
      case 'movementAnalysis':
        return <MovementAnalysisView />;
      case 'trialBalance':
        return <TrialBalanceView />;
      case 'pnl':
        return <ProfitAndLossView />;
      case 'balanceSheet':
        return <BalanceSheetView />;
      case 'ratioAndCashFlow':
        return <RatioAndCashFlowView />;
      case 'exceptionReports':
        return <ExceptionReportsView />;
      case 'stockSummary':
        return <StockSummaryView />;
      case 'billsOutstanding':
        return <BillsOutstandingView />;
      case 'gstSummary':
        return <GstSummaryView />;
      case 'masters':
        return <MastersView />;
      case 'partners':
        return <PartnersView />;
      case 'capitalNote':
        return <PartnersCapitalNote />;
      case 'xmlMigration':
        return <TallyMigrationView />;
      case 'plugins':
        return <PluginsView />;
      case 'configure':
        return <SettingsHubView defaultSection="vouchers" />;
      case 'features':
        return <SettingsHubView defaultSection="features" />;
      case 'editLog':
        return <EditLogView />;
      case 'yearEndClosing':
        return <YearEndClosingWizard />;
      case 'universalReport':
        return <UniversalReportView />;
      case 'banking':
        return <BankingBrsView />;
      case 'gstHub':
        return <GstHubView />;
      case 'einvoiceCenter':
        return <EinvoiceCenterView />;
      case 'ewayCenter':
        return <EwayCenterView />;
      case 'taxCenter':
        return <TaxCenterView />;
      case 'backupRestore':
        return <BackupRestoreView />;
      case 'compliance':
        return <ComplianceCalendarView />;
      case 'inventoryHub':
        return <AdvancedInventoryView />;
      case 'stockHub':
        return <StockHubView />;
      case 'salesHub':
        return <SalesHubView />;
      case 'purchaseHub':
        return <PurchaseHubView />;
      case 'accountsHub':
        return <AccountsHubView />;
      case 'taxHub':
        return <TaxHubView />;
      case 'dataHub':
        return <DataHubView />;
      case 'institution':
        return <TrustSchoolView />;
      case 'scanBill':
        return <ScanBillView />;
      case 'voiceAssistant':
        return <VoiceAssistantView />;
      case 'fixedAssetsSchedule':
        return <FixedAssetScheduleContainer />;
      case 'statutoryUpdates':
        return <StatutoryUpdatesContainer />;
      case 'blockedItcRegister':
        return <BlockedItcRegisterContainer />;
      case 'yearEndPack':
        return <YearEndPackView />;
      case 'proposedEntries':
        return <ProposedEntriesView />;
      case 'reconciliationWorkbench':
        return <ReconciliationWorkbenchView />;
      default:
        return <DashboardView />;
    }
  };

  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <ErrorBoundary
      scope="tab"
      screenTitle={activeView}
      resetKey={activeView}
      onReset={onResetToHome}
    >
      {renderInner()}
      <CommandPaletteModal isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </ErrorBoundary>
  );
};
