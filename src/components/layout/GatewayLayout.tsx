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

// Modals
import { InlineMasterModal } from '../masters/InlineMasterModal';
import { GoToModal } from '../modals/GoToModal';
import { DateModal } from '../modals/DateModal';
import { ShortcutsModal } from '../modals/ShortcutsModal';
import { CompanyModal } from '../modals/CompanyModal';
import { LockDateModal } from '../modals/LockDateModal';
import { TaxInvoicePrint } from '../print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../print/ThermalReceiptPrint';

export const GatewayLayout: React.FC = () => {
  const { activeView, loading, masterModalCallback, closeMasterModal, isLockDateModalOpen, setIsLockDateModalOpen } = useApp();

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

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return <DashboardView />;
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
      <ShortcutsModal />
      <CompanyModal />
      <LockDateModal isOpen={isLockDateModalOpen} onClose={() => setIsLockDateModalOpen(false)} />
      <TaxInvoicePrint />
      <ThermalReceiptPrint />
    </div>
  );
};
