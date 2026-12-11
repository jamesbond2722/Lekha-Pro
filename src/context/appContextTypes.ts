import {
  FullBackupData, Company, Ledger, StockItem, StockGroup, StockCategory, Godown,
  Voucher, PluginSettings, AuditLog, AccountGroup, Unit, VoucherType, WorkspaceTab
} from '../types';
import { AppView, MasterModalType } from './useUIState';
import { RecentCompanyEntry } from './useDataContext';
import { VoucherDraftReturn } from './useVoucherDraft';
import type { PendingCompanyAuthState } from './useCompanySwitching';

export interface AppContextType {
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

  tabs: WorkspaceTab[];
  activeTabId: string;
  activeTab: WorkspaceTab;
  openTab: (view: AppView, customTitle?: string, metadata?: any) => void;
  closeTab: (tabId: string) => void;
  renameTab: (tabId: string, title: string) => void;
  switchTab: (tabId: string) => void;
  nextTab: () => void;
  previousTab: () => void;
  closeActiveTab: () => void;
  jumpToTabIndex: (index: number) => void;
  jumpToHome: () => void;

  activeView: AppView;
  setActiveView: (view: AppView) => void;
  isVisualMode: boolean;
  setIsVisualMode: (val: boolean) => void;
  isAppearanceModalOpen: boolean;
  setIsAppearanceModalOpen: (val: boolean) => void;
  isGlossaryModalOpen: boolean;
  setIsGlossaryModalOpen: (val: boolean) => void;
  isExitConfirmOpen: boolean;
  setIsExitConfirmOpen: (val: boolean) => void;
  isCalculatorOpen?: boolean;
  setIsCalculatorOpen?: (open: boolean) => void;
  lastCalcTargetInput?: HTMLInputElement | null;
  setLastCalcTargetInput?: (el: HTMLInputElement | null) => void;
  handleEscapeBack: () => void;
  currentDate: string;
  setCurrentDate: (date: string) => void;

  voucherDraft: VoucherDraftReturn;
  forceCloseVoucherTab: () => void;
  isVoucherModalOpen: boolean;
  voucherModalType: VoucherType;
  editingVoucher: Voucher | null;
  openVoucherModal: (
    type: VoucherType,
    voucherToEdit?: Voucher,
    preset?: import('./useVoucherDraft').VoucherOpenPreset
  ) => void;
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
  switchCompanyError?: string | null;
  clearSwitchCompanyError?: () => void;
  pendingCompanyAuth?: PendingCompanyAuthState | null;
  switchAuthBusy?: boolean;
  submitCompanyAuth?: (username: string, password: string) => Promise<boolean>;
  cancelCompanyAuth?: () => void;
  closeCompany: () => Promise<void>;
  deleteCompany?: (
    filePath: string,
    mode: 'remove_recent' | 'trash' | 'permanent',
    password?: string
  ) => Promise<{ success: boolean; error?: string }>;
  recentCompanies: RecentCompanyEntry[];
  updatePluginSettings: (settings: Partial<PluginSettings>) => Promise<void>;
  handleBackup: () => void;
  handleRestore: (file: File) => Promise<void>;
  refreshData: () => Promise<void>;
}
