import React, { createContext, useContext } from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  StockGroup,
  Voucher, 
  PluginSettings, 
  AuditLog, 
  AccountGroup, 
  Unit, 
  VoucherType,
  WorkspaceTab 
} from '../types';
import { useUIState, AppView } from './useUIState';
import { useDataContext } from './useDataContext';
import { VoucherDraftReturn } from './useVoucherDraft';

export type { AppView, WorkspaceTab };

export interface AppContextType {
  // Data
  data: FullBackupData | null;
  activeCompany: Company | null;
  ledgers: Ledger[];
  groups: AccountGroup[];
  stockGroups: StockGroup[];
  units: Unit[];
  stockItems: StockItem[];
  vouchers: Voucher[];
  pluginSettings: PluginSettings;
  auditLogs: AuditLog[];
  loading: boolean;

  // Workspace Tabs
  tabs: WorkspaceTab[];
  activeTabId: string;
  activeTab: WorkspaceTab;
  openTab: (view: AppView, customTitle?: string) => void;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  nextTab: () => void;
  previousTab: () => void;
  closeActiveTab: () => void;
  jumpToTabIndex: (index: number) => void;
  jumpToHome: () => void;

  // View state
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  isVisualMode: boolean;
  setIsVisualMode: (val: boolean) => void;
  currentDate: string;
  setCurrentDate: (date: string) => void;

  // Voucher Draft & Modals
  voucherDraft: VoucherDraftReturn;
  forceCloseVoucherTab: () => void;
  isVoucherModalOpen: boolean;
  voucherModalType: VoucherType;
  editingVoucher: Voucher | null;
  openVoucherModal: (type: VoucherType, voucherToEdit?: Voucher) => void;
  closeVoucherModal: () => void;

  isMasterModalOpen: boolean;
  masterModalType: 'ledger' | 'stockItem' | 'group' | 'stockGroup';
  masterModalCallback: ((id: string, name: string, type: 'ledger' | 'stockItem' | 'group' | 'stockGroup') => void) | null;
  openMasterModal: (type: 'ledger' | 'stockItem' | 'group' | 'stockGroup', callback?: (id: string, name: string, type: 'ledger' | 'stockItem' | 'group' | 'stockGroup') => void) => void;
  closeMasterModal: () => void;

  isGoToModalOpen: boolean;
  setIsGoToModalOpen: (open: boolean) => void;

  isDateModalOpen: boolean;
  setIsDateModalOpen: (open: boolean) => void;

  isShortcutsModalOpen: boolean;
  setIsShortcutsModalOpen: (open: boolean) => void;

  isCompanyModalOpen: boolean;
  setIsCompanyModalOpen: (open: boolean) => void;

  printVoucher: Voucher | null;
  setPrintVoucher: (vch: Voucher | null) => void;
  printMode: 'taxInvoice' | 'thermal';
  setPrintMode: (mode: 'taxInvoice' | 'thermal') => void;

  // Actions
  saveVoucher: (vch: Voucher) => Promise<void>;
  deleteVoucher: (id: string) => Promise<void>;
  saveLedger: (ledger: Ledger) => Promise<void>;
  deleteLedger: (id: string) => Promise<void>;
  saveGroup: (group: AccountGroup) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;
  saveStockGroup: (group: StockGroup) => Promise<void>;
  deleteStockGroup: (id: string) => Promise<void>;
  saveStockItem: (item: StockItem) => Promise<void>;
  deleteStockItem: (id: string) => Promise<void>;
  saveCompany: (comp: Company) => Promise<void>;
  switchCompany: (companyId: string) => void;
  updatePluginSettings: (settings: Partial<PluginSettings>) => Promise<void>;
  handleBackup: () => void;
  handleRestore: (file: File) => Promise<void>;
  handleResetDemo: () => Promise<void>;
  refreshData: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const ui = useUIState();
  const data = useDataContext(ui);

  const value: AppContextType = {
    // Data state
    data: data.data,
    activeCompany: data.activeCompany,
    ledgers: data.ledgers,
    groups: data.groups,
    stockGroups: data.stockGroups,
    units: data.units,
    stockItems: data.stockItems,
    vouchers: data.vouchers,
    pluginSettings: data.pluginSettings,
    auditLogs: data.auditLogs,
    loading: data.loading,

    // Tabs
    tabs: ui.tabs,
    activeTabId: ui.activeTabId,
    activeTab: ui.activeTab,
    openTab: ui.openTab,
    closeTab: ui.closeTab,
    switchTab: ui.switchTab,
    nextTab: ui.nextTab,
    previousTab: ui.previousTab,
    closeActiveTab: ui.closeActiveTab,
    jumpToTabIndex: ui.jumpToTabIndex,
    jumpToHome: ui.jumpToHome,

    // UI state
    activeView: ui.activeView,
    setActiveView: ui.setActiveView,
    isVisualMode: ui.isVisualMode,
    setIsVisualMode: ui.setIsVisualMode,
    currentDate: ui.currentDate,
    setCurrentDate: ui.setCurrentDate,

    // Voucher draft & modal state
    voucherDraft: ui.voucherDraft,
    forceCloseVoucherTab: ui.forceCloseVoucherTab,
    isVoucherModalOpen: ui.isVoucherModalOpen,
    voucherModalType: ui.voucherModalType,
    editingVoucher: ui.editingVoucher,
    openVoucherModal: ui.openVoucherModal,
    closeVoucherModal: ui.closeVoucherModal,

    isMasterModalOpen: ui.isMasterModalOpen,
    masterModalType: ui.masterModalType,
    masterModalCallback: ui.masterModalCallback,
    openMasterModal: ui.openMasterModal,
    closeMasterModal: ui.closeMasterModal,

    isGoToModalOpen: ui.isGoToModalOpen,
    setIsGoToModalOpen: ui.setIsGoToModalOpen,
    isDateModalOpen: ui.isDateModalOpen,
    setIsDateModalOpen: ui.setIsDateModalOpen,
    isShortcutsModalOpen: ui.isShortcutsModalOpen,
    setIsShortcutsModalOpen: ui.setIsShortcutsModalOpen,
    isCompanyModalOpen: ui.isCompanyModalOpen,
    setIsCompanyModalOpen: ui.setIsCompanyModalOpen,

    printVoucher: ui.printVoucher,
    setPrintVoucher: ui.setPrintVoucher,
    printMode: ui.printMode,
    setPrintMode: ui.setPrintMode,

    // Action handlers
    saveVoucher: data.saveVoucher,
    deleteVoucher: data.deleteVoucher,
    saveLedger: data.saveLedger,
    deleteLedger: data.deleteLedger,
    saveGroup: data.saveGroup,
    deleteGroup: data.deleteGroup,
    saveStockGroup: data.saveStockGroup,
    deleteStockGroup: data.deleteStockGroup,
    saveStockItem: data.saveStockItem,
    deleteStockItem: data.deleteStockItem,
    saveCompany: data.saveCompany,
    switchCompany: data.switchCompany,
    updatePluginSettings: data.updatePluginSettings,
    handleBackup: data.handleBackup,
    handleRestore: data.handleRestore,
    handleResetDemo: data.handleResetDemo,
    refreshData: data.refreshData
  };

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
