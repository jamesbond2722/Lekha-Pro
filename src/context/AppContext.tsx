import React, { createContext, useContext } from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  StockGroup,
  StockCategory,
  Godown,
  Voucher, 
  PluginSettings, 
  AuditLog, 
  AccountGroup, 
  Unit, 
  VoucherType,
  WorkspaceTab 
} from '../types';
import { useUIState, AppView, MasterModalType } from './useUIState';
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
  categories: StockCategory[];
  godowns: Godown[];
  units: Unit[];
  stockItems: StockItem[];
  vouchers: Voucher[];
  pluginSettings: PluginSettings;
  auditLogs: AuditLog[];
  loading: boolean;
  backendError?: string | null;

  // Workspace Tabs
  tabs: WorkspaceTab[];
  activeTabId: string;
  activeTab: WorkspaceTab;
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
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
  masterModalType: MasterModalType;
  masterModalCallback: ((id: string, name: string, type: MasterModalType) => void) | null;
  openMasterModal: (type: MasterModalType, callback?: (id: string, name: string, type: MasterModalType) => void) => void;
  closeMasterModal: () => void;

  isGoToModalOpen: boolean;
  setIsGoToModalOpen: (open: boolean) => void;

  isDateModalOpen: boolean;
  setIsDateModalOpen: (open: boolean) => void;

  // Reporting period (Ctrl+F2). Null means "as on the working date".
  isPeriodModalOpen: boolean;
  setIsPeriodModalOpen: (open: boolean) => void;
  periodFrom: string | null;
  periodTo: string | null;
  setPeriod: (from: string | null, to: string | null) => void;

  isShortcutsModalOpen: boolean;
  setIsShortcutsModalOpen: (open: boolean) => void;

  isCompanyModalOpen: boolean;
  setIsCompanyModalOpen: (open: boolean) => void;

  isLockDateModalOpen: boolean;
  setIsLockDateModalOpen: (open: boolean) => void;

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
  saveCategory: (cat: StockCategory) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveUnit: (unit: Unit) => Promise<void>;
  deleteUnit: (id: string) => Promise<void>;
  saveGodown: (godown: Godown) => Promise<void>;
  deleteGodown: (id: string) => Promise<void>;
  saveItemGodownBalances: (itemId: string, balances: any[]) => Promise<void>;
  saveStockItem: (item: StockItem) => Promise<void>;
  deleteStockItem: (id: string) => Promise<void>;
  saveCompany: (comp: Company) => Promise<void>;
  switchCompany: (companyId: string) => Promise<boolean>;
  updatePluginSettings: (settings: Partial<PluginSettings>) => Promise<void>;
  handleBackup: () => void;
  handleRestore: (file: File) => Promise<void>;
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
    categories: data.categories,
    godowns: data.godowns,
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
    isPeriodModalOpen: ui.isPeriodModalOpen,
    setIsPeriodModalOpen: ui.setIsPeriodModalOpen,
    periodFrom: ui.periodFrom,
    periodTo: ui.periodTo,
    setPeriod: ui.setPeriod,
    setIsDateModalOpen: ui.setIsDateModalOpen,
    isShortcutsModalOpen: ui.isShortcutsModalOpen,
    setIsShortcutsModalOpen: ui.setIsShortcutsModalOpen,
    isCompanyModalOpen: ui.isCompanyModalOpen,
    setIsCompanyModalOpen: ui.setIsCompanyModalOpen,
    isLockDateModalOpen: ui.isLockDateModalOpen,
    setIsLockDateModalOpen: ui.setIsLockDateModalOpen,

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
    saveCategory: data.saveCategory,
    deleteCategory: data.deleteCategory,
    saveUnit: data.saveUnit,
    deleteUnit: data.deleteUnit,
    saveGodown: data.saveGodown,
    deleteGodown: data.deleteGodown,
    saveItemGodownBalances: data.saveItemGodownBalances,
    saveStockItem: data.saveStockItem,
    deleteStockItem: data.deleteStockItem,
    saveCompany: data.saveCompany,
    switchCompany: data.switchCompany,
    updatePluginSettings: data.updatePluginSettings,
    handleBackup: data.handleBackup,
    handleRestore: data.handleRestore,
    refreshData: data.refreshData,
    backendError: data.backendError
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
