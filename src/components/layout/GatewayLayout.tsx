import React from 'react';
import { useApp } from '../../context/AppContext';
import { TopBar } from './TopBar';
import { TabBar } from './TabBar';
import { GatewayMenu } from './GatewayMenu';
import { FunctionRibbon } from './FunctionRibbon';
import { KeyboardManager } from '../common/KeyboardManager';

// Views
import { DashboardView } from '../dashboard/DashboardView';
import { VoucherView } from '../vouchers/VoucherView';
import { DayBookView } from '../reports/DayBookView';
import { TrialBalanceView } from '../reports/TrialBalanceView';
import { ProfitAndLossView } from '../reports/ProfitAndLossView';
import { BalanceSheetView } from '../reports/BalanceSheetView';
import { StockSummaryView } from '../reports/StockSummaryView';
import { GstSummaryView } from '../reports/GstSummaryView';
import { MastersView } from '../masters/MastersView';
import { PartnersView } from '../partners/PartnersView';
import { PartnersCapitalNote } from '../reports/PartnersCapitalNote';
import { TallyMigrationView } from '../utilities/TallyMigrationView';
import { PluginsView } from '../plugins/PluginsView';
import { FeaturesView } from '../features/FeaturesView';
import { EditLogView } from '../audit/EditLogView';
import { YearEndClosingWizard } from '../modals/YearEndClosingWizard';
import { UniversalReportView } from '../reports/UniversalReportView';
import { SystemCheckView } from '../utilities/SystemCheckView';
import { BankingBrsView } from '../banking/BankingBrsView';
import { GstHubView } from '../gst/GstHubView';
import { TaxCenterView } from '../tax/TaxCenterView';
import { BackupRestoreView } from '../utilities/BackupRestoreView';
import { ComplianceCalendarView } from '../compliance/ComplianceCalendarView';
import { AdvancedInventoryView } from '../inventory/AdvancedInventoryView';
import { TrustSchoolView } from '../institution/TrustSchoolView';

// Modals
import { InlineMasterModal } from '../masters/InlineMasterModal';
import { GoToModal } from '../modals/GoToModal';
import { DateModal } from '../modals/DateModal';
import { PeriodModal } from '../modals/PeriodModal';
import { ShortcutsModal } from '../modals/ShortcutsModal';
import { CompanyModal } from '../modals/CompanyModal';
import { LockDateModal } from '../modals/LockDateModal';
import { TaxInvoicePrint } from '../print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../print/ThermalReceiptPrint';
import { WelcomeScreen } from '../onboarding/WelcomeScreen';
import { BackendError } from '../common/BackendError';
import { OutOfScopeView } from './OutOfScopeView';
import { isViewEnabled } from '../../config/releaseScope';

export const GatewayLayout: React.FC = () => {
  const { 
    activeCompany, 
    activeView, 
    loading, 
    backendError, 
    refreshData,
    isVisualMode,
    isCompanyModalOpen, 
    setIsCompanyModalOpen,
    masterModalCallback, 
    closeMasterModal, 
    isLockDateModalOpen, 
    setIsLockDateModalOpen 
  } = useApp();

  if (backendError) {
    return <BackendError errorMessage={backendError} onRetry={refreshData} />;
  }

  if (loading) {
    return (
      <div className="h-screen w-screen bg-[#0A192F] flex flex-col items-center justify-center text-white font-mono space-y-3">
        <div className="w-12 h-12 border-4 border-[#F7B500] border-t-transparent rounded-full animate-spin"></div>
        <div className="text-sm font-bold tracking-wider uppercase text-amber-300">
          Loading LekhaPro 100% Offline Database...
        </div>
      </div>
    );
  }

  if (!activeCompany) {
    return (
      <div className="h-screen w-screen bg-[#081526] overflow-auto">
        <WelcomeScreen />
        <CompanyModal />
      </div>
    );
  }

  const renderActiveView = () => {
    // Release gate: a view disabled in src/config/releaseScope.ts is never
    // rendered, even if a restored tab or shortcut points at it.
    if (!isViewEnabled(activeView)) {
      return <OutOfScopeView view={activeView} />;
    }

    switch (activeView) {
      case 'dashboard':
        return isVisualMode ? (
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
      case 'trialBalance':
        return <TrialBalanceView />;
      case 'pnl':
        return <ProfitAndLossView />;
      case 'balanceSheet':
        return <BalanceSheetView />;
      case 'stockSummary':
        return <StockSummaryView />;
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
      case 'features':
        return <FeaturesView />;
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
      case 'taxCenter':
        return <TaxCenterView />;
      case 'backupRestore':
        return <BackupRestoreView />;
      case 'compliance':
        return <ComplianceCalendarView />;
      case 'inventoryHub':
        return <AdvancedInventoryView />;
      case 'institution':
        return <TrustSchoolView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0A192F] text-slate-100 overflow-hidden font-sans">
      {/* Global Keyboard Shortcuts Listener */}
      <KeyboardManager />

      {/* Top Bar Navigation */}
      <TopBar />

      {/* Workspace Tab Bar */}
      <TabBar />

      {/* Split-Screen Gateway Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Workspace */}
        <main className="flex-1 flex flex-col overflow-hidden bg-[#0A192F]">
          {renderActiveView()}
        </main>

        {/* Right Gateway Menu (25%) */}
        <GatewayMenu />

        {/* Far-Right Vertical Function Ribbon (10%) */}
        <FunctionRibbon />
      </div>

      {/* Global Interactive Modals */}
      <InlineMasterModal
        onSuccess={(id, name, type) => {
          if (masterModalCallback) {
            masterModalCallback(id, name, type);
          }
          closeMasterModal();
        }}
      />
      <GoToModal />
      <DateModal />
      <PeriodModal />
      <ShortcutsModal />
      <CompanyModal />
      <LockDateModal isOpen={isLockDateModalOpen} onClose={() => setIsLockDateModalOpen(false)} />
      <TaxInvoicePrint />
      <ThermalReceiptPrint />
    </div>
  );
};
