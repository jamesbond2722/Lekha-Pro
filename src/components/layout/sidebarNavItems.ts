import React from 'react';
import {
  Home,
  ShoppingBag,
  ShoppingCart,
  ArrowDownLeft,
  BookOpen,
  Users,
  Scale,
  BarChart3,
  FileSpreadsheet,
  Package,
  FileCheck,
  Landmark,
  Receipt,
  Database,
  Settings,
  Upload,
  FileSearch,
  Mic,
  Puzzle
} from 'lucide-react';
import { AppView, VoucherType } from '../../types';
import { isViewEnabled } from '../../config/releaseScope';
import type { TranslationKey } from '../../i18n/types';
import { translateTerm } from '../../i18n/translate';

export interface SidebarNavEntry {
  id: string;
  label: string;
  icon: React.ElementType;
  view?: AppView;
  isActive?: boolean;
  onClick: () => void;
  hidden?: boolean;
  isAi?: boolean;
}

export interface SidebarNavGroup {
  title: string;
  items: SidebarNavEntry[];
}

interface BuildSidebarParams {
  activeView: AppView;
  isInventoryEnabled: boolean;
  isGstEnabled: boolean;
  showPartnerEntries: boolean;
  setActiveView: (view: AppView) => void;
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
  openVoucherModal: (type: VoucherType) => void;
  t?: (key: TranslationKey) => string;
}

export function buildSidebarNavGroups({
  activeView,
  isInventoryEnabled,
  isGstEnabled,
  showPartnerEntries,
  setActiveView,
  openTab,
  openVoucherModal,
  t = (key) => translateTerm(key, 'en')
}: BuildSidebarParams): SidebarNavGroup[] {
  const groups: SidebarNavGroup[] = [
    {
      title: t('secOverview'),
      items: [
        {
          id: 'home',
          label: t('navHome'),
          icon: Home,
          view: 'dashboard',
          isActive: activeView === 'dashboard',
          onClick: () => setActiveView('dashboard')
        }
      ]
    },
    {
      title: t('secBillingBooks'),
      items: [
        { id: 'sales', label: t('navSalesInvoice'), icon: ShoppingBag, view: 'vouchers', onClick: () => openVoucherModal('Sales') },
        { id: 'purchase', label: t('navPurchaseBill'), icon: ShoppingCart, view: 'vouchers', onClick: () => openVoucherModal('Purchase') },
        { id: 'scanBill', label: 'Scan Bill (AI)', icon: FileSearch, view: 'scanBill', isActive: activeView === 'scanBill', isAi: true, onClick: () => openTab('scanBill', 'Scan Purchase Bill') },
        { id: 'voiceAssistant', label: 'Voice / Quick Entry (AI)', icon: Mic, view: 'voiceAssistant', isActive: activeView === 'voiceAssistant', isAi: true, onClick: () => openTab('voiceAssistant', 'Voice & Quick Entry') },
        { id: 'receipt', label: t('navReceiveMoney'), icon: ArrowDownLeft, view: 'vouchers', onClick: () => openVoucherModal('Receipt') },
        { id: 'daybook', label: t('navDayBook'), icon: BookOpen, view: 'daybook', isActive: activeView === 'daybook', onClick: () => setActiveView('daybook') },
        { id: 'masters', label: t('navPartiesItems'), icon: Users, view: 'masters', isActive: activeView === 'masters', onClick: () => setActiveView('masters') }
      ]
    },
    {
      title: t('secReportsGroup'),
      items: [
        { id: 'bs', label: t('navBalanceSheet'), icon: Scale, view: 'balanceSheet', isActive: activeView === 'balanceSheet', onClick: () => setActiveView('balanceSheet') },
        { id: 'pnl', label: t('navProfitAndLoss'), icon: BarChart3, view: 'pnl', isActive: activeView === 'pnl', onClick: () => setActiveView('pnl') },
        { id: 'tb', label: t('navTrialBalance'), icon: FileSpreadsheet, view: 'trialBalance', isActive: activeView === 'trialBalance', onClick: () => setActiveView('trialBalance') },
        { id: 'ledger', label: t('navLedgerVouchers'), icon: Receipt, view: 'ledgerStatement', isActive: activeView === 'ledgerStatement', onClick: () => openTab('ledgerStatement', 'Ledger Vouchers') },
        { id: 'outstanding', label: t('navBillsOutstanding'), icon: FileSpreadsheet, view: 'billsOutstanding', isActive: activeView === 'billsOutstanding', onClick: () => openTab('billsOutstanding', 'Bills Outstanding') },
        { id: 'stock', label: t('navStockSummary'), icon: Package, view: 'stockSummary', isActive: activeView === 'stockSummary' || activeView === 'inventoryHub', onClick: () => setActiveView('stockSummary'), hidden: !isInventoryEnabled },
        { id: 'fixedAssetsSchedule', label: 'Fixed Assets Schedule', icon: Scale, view: 'fixedAssetsSchedule', isActive: activeView === 'fixedAssetsSchedule', onClick: () => openTab('fixedAssetsSchedule', 'Fixed Assets & Depreciation') },
        { id: 'yearEndPack', label: 'Year-End CA Pack', icon: FileSpreadsheet, view: 'yearEndPack', isActive: activeView === 'yearEndPack', onClick: () => openTab('yearEndPack', 'Year-End CA Pack') },
        { id: 'reconciliationWorkbench', label: 'Drafts & Reconciliation', icon: Scale, view: 'reconciliationWorkbench', isActive: activeView === 'reconciliationWorkbench' || activeView === 'proposedEntries', onClick: () => openTab('reconciliationWorkbench', 'Reconciliation & Drafts') }
      ]
    },
    {
      title: t('secGstBankingTax'),
      items: [
        { id: 'gst', label: t('navGstReturns'), icon: FileCheck, view: 'gstHub', isActive: activeView === 'gstHub' || activeView === 'compliance' || activeView === 'blockedItcRegister' || activeView === 'statutoryUpdates', onClick: () => setActiveView('gstHub'), hidden: !isGstEnabled },
        { id: 'banking', label: t('navBankingBrs'), icon: Landmark, view: 'banking', isActive: activeView === 'banking', onClick: () => setActiveView('banking') },
        { id: 'tax', label: t('navTdsTax'), icon: Receipt, view: 'taxCenter', isActive: activeView === 'taxCenter', onClick: () => setActiveView('taxCenter') },
        { id: 'partners', label: t('navPartnersCapital'), icon: Users, view: 'partners', isActive: activeView === 'partners', onClick: () => setActiveView('partners'), hidden: !showPartnerEntries }
      ]
    },
    {
      title: t('secDataSettings'),
      items: [
        { id: 'backup', label: t('navBackupRestore'), icon: Database, view: 'backupRestore', isActive: activeView === 'backupRestore', onClick: () => setActiveView('backupRestore') },
        { id: 'migration', label: t('navImportMigration'), icon: Upload, view: 'xmlMigration', isActive: activeView === 'xmlMigration', onClick: () => setActiveView('xmlMigration') },
        { id: 'plugins', label: 'AI Plugin Studio', icon: Puzzle, view: 'plugins', isActive: activeView === 'plugins', isAi: true, onClick: () => openTab('plugins', 'AI Plugin Studio') },
        {
          id: 'settings',
          label: t('navSettings'),
          icon: Settings,
          view: 'configure',
          isActive: activeView === 'configure' || activeView === 'features',
          onClick: () => setActiveView('configure')
        }
      ]
    }
  ];

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.hidden && (!item.view || isViewEnabled(item.view)))
    }))
    .filter((group) => group.items.length > 0);
}
