import React from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Home, 
  X, 
  FileText, 
  FileSpreadsheet, 
  BarChart3, 
  Scale, 
  Package, 
  FileCheck, 
  BookOpen, 
  SlidersHorizontal, 
  Database,
  Layers,
  Receipt
} from 'lucide-react';
import { AppView } from '../../types';
import { useTranslation } from '../../i18n/LanguageContext';
import type { TranslationKey } from '../../i18n/types';

const TAB_TITLE_KEYS: Partial<Record<AppView, TranslationKey>> = {
  dashboard: 'navHome',
  masters: 'navPartiesItems',
  vouchers: 'navVouchersEntry',
  daybook: 'navDayBook',
  ledgerStatement: 'navLedgerVouchers',
  trialBalance: 'navTrialBalance',
  pnl: 'navProfitAndLoss',
  balanceSheet: 'navBalanceSheet',
  stockSummary: 'navStockSummary',
  gstSummary: 'navGstReturns',
  gstHub: 'navGstReturns',
  banking: 'navBankingBrs',
  taxCenter: 'navTdsTax',
  compliance: 'navDueDates',
  partners: 'navPartnersCapital',
  backupRestore: 'navBackupRestore',
  xmlMigration: 'navImportMigration',
  features: 'navFeatures',
  configure: 'navSettings'
};

export const TabBar: React.FC = () => {
  const { tabs, activeTabId, switchTab, closeTab, voucherDraft } = useApp();
  const { t, tr } = useTranslation();

  const getTabIcon = (view: AppView, isPinned?: boolean) => {
    if (isPinned || view === 'dashboard') {
      return <Home className="w-3.5 h-3.5 text-accent shrink-0" />;
    }
    switch (view) {
      case 'vouchers':
        return <Receipt className="w-3.5 h-3.5 text-success shrink-0" />;
      case 'daybook':
        return <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" />;
      case 'trialBalance':
        return <FileSpreadsheet className="w-3.5 h-3.5 text-success shrink-0" />;
      case 'pnl':
        return <BarChart3 className="w-3.5 h-3.5 text-accent shrink-0" />;
      case 'balanceSheet':
        return <Scale className="w-3.5 h-3.5 text-success shrink-0" />;
      case 'stockSummary':
        return <Package className="w-3.5 h-3.5 text-accent shrink-0" />;
      case 'gstSummary':
        return <FileCheck className="w-3.5 h-3.5 text-danger shrink-0" />;
      case 'masters':
        return <Layers className="w-3.5 h-3.5 text-accent shrink-0" />;
      case 'xmlMigration':
        return <Database className="w-3.5 h-3.5 text-warning shrink-0" />;
      case 'plugins':
      case 'configure':
        return <SlidersHorizontal className="w-3.5 h-3.5 text-accent shrink-0" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-fg-muted shrink-0" />;
    }
  };

  return (
    <div className="print:hidden relative bg-app border-b border-line px-3 pt-1 flex items-end overflow-x-auto select-none shrink-0 min-h-[2.5rem] z-10">
      <div className="flex items-center space-x-1 min-w-max">
        {tabs.map((tab, idx) => {
          const isActive = tab.id === activeTabId;
          const isVoucherDirty = tab.id === 'tab_vouchers' && voucherDraft.draft.isDirty;

          return (
            <div
              key={tab.id}
              onClick={() => switchTab(tab.id)}
              className={`group flex items-center space-x-2 px-3 py-1.5 rounded-t-lg text-xs cursor-pointer transition relative border-x border-t ${
                isActive
                  ? 'bg-surface text-fg font-semibold border-line shadow-sm -mb-px pb-2'
                  : 'bg-transparent border-transparent text-fg-secondary hover:text-fg hover:bg-surface-subtle'
              }`}
              title={`${tab.title} (Ctrl+${idx + 1})${isVoucherDirty ? ' • Unsaved changes' : ''}`}
            >
              {isActive && (
                <span className="absolute top-0 inset-x-2 h-0.5 rounded-full bg-accent" aria-hidden="true" />
              )}
              {getTabIcon(tab.view, tab.isPinned)}
              <span className="truncate max-w-[240px] leading-normal">
                {TAB_TITLE_KEYS[tab.view] && !tab.metadata?.ledgerName
                  ? t(TAB_TITLE_KEYS[tab.view]!)
                  : tr(tab.title)}
              </span>

              {isVoucherDirty && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" title="Unsaved changes"></span>
              )}

              {tab.closable && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className="p-0.5 rounded text-fg-muted hover:text-fg hover:bg-app transition opacity-70 group-hover:opacity-100"
                  title="Close Tab (Ctrl+W)"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
