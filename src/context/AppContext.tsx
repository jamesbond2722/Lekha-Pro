import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  Voucher, 
  PluginSettings, 
  AuditLog, 
  AccountGroup, 
  Unit, 
  VoucherType 
} from '../types';
import { 
  loadApplicationData, 
  saveApplicationData, 
  loadDataSync,
  exportBackupFile, 
  importBackupFile, 
  resetDatabaseToDemo 
} from '../services/storage';
import { generateId, getTodayIsoString } from '../utils/formatters';

export type AppView = 
  | 'dashboard' 
  | 'vouchers' 
  | 'daybook' 
  | 'trialBalance' 
  | 'pnl' 
  | 'balanceSheet' 
  | 'stockSummary' 
  | 'gstSummary' 
  | 'masters' 
  | 'xmlMigration' 
  | 'plugins';

interface AppContextType {
  // Data
  data: FullBackupData | null;
  activeCompany: Company | null;
  ledgers: Ledger[];
  groups: AccountGroup[];
  units: Unit[];
  stockItems: StockItem[];
  vouchers: Voucher[];
  pluginSettings: PluginSettings;
  auditLogs: AuditLog[];
  loading: boolean;

  // View state
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  isVisualMode: boolean;
  setIsVisualMode: (val: boolean) => void;
  currentDate: string;
  setCurrentDate: (date: string) => void;

  // Modals
  isVoucherModalOpen: boolean;
  voucherModalType: VoucherType;
  editingVoucher: Voucher | null;
  openVoucherModal: (type: VoucherType, voucherToEdit?: Voucher) => void;
  closeVoucherModal: () => void;

  isMasterModalOpen: boolean;
  masterModalType: 'ledger' | 'stockItem';
  openMasterModal: (type: 'ledger' | 'stockItem') => void;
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
  saveStockItem: (item: StockItem) => Promise<void>;
  saveCompany: (comp: Company) => Promise<void>;
  switchCompany: (companyId: string) => void;
  updatePluginSettings: (settings: Partial<PluginSettings>) => Promise<void>;
  handleBackup: () => void;
  handleRestore: (file: File) => Promise<void>;
  handleResetDemo: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Initialize synchronously - ZERO loading delay!
  const [data, setData] = useState<FullBackupData>(() => loadDataSync());
  const [loading, setLoading] = useState<boolean>(false);
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [isVisualMode, setIsVisualMode] = useState<boolean>(() => {
    const d = loadDataSync();
    return d.pluginSettings?.defaultVisualMode ?? true;
  });
  const [currentDate, setCurrentDate] = useState<string>(getTodayIsoString());

  // Modals state
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState<boolean>(false);
  const [voucherModalType, setVoucherModalType] = useState<VoucherType>('Sales');
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null);

  const [isMasterModalOpen, setIsMasterModalOpen] = useState<boolean>(false);
  const [masterModalType, setMasterModalType] = useState<'ledger' | 'stockItem'>('ledger');

  const [isGoToModalOpen, setIsGoToModalOpen] = useState<boolean>(false);
  const [isDateModalOpen, setIsDateModalOpen] = useState<boolean>(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState<boolean>(false);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState<boolean>(false);

  // Print modal
  const [printVoucher, setPrintVoucher] = useState<Voucher | null>(null);
  const [printMode, setPrintMode] = useState<'taxInvoice' | 'thermal'>('taxInvoice');

  // Background check for latest data
  useEffect(() => {
    loadApplicationData().then((loadedData) => {
      if (loadedData) {
        setData(loadedData);
      }
    }).catch(() => {});
  }, []);

  const activeCompany = data?.companies[0] || null;
  const ledgers = data?.ledgers || [];
  const groups = data?.groups || [];
  const units = data?.units || [];
  const stockItems = data?.stockItems || [];
  const vouchers = data?.vouchers || [];
  const pluginSettings = data?.pluginSettings || {
    thermalReceipt: true,
    thermalPaperWidth: '80mm',
    whatsappShare: true,
    customWeightDimensions: true,
    eWayBillFields: true,
    multiCurrency: false,
    auditTrail: true,
    defaultVisualMode: true,
    theme: 'tally'
  };
  const auditLogs = data?.auditLogs || [];

  const updateStateAndPersist = async (newData: FullBackupData) => {
    setData(newData);
    await saveApplicationData(newData);
  };

  const openVoucherModal = (type: VoucherType, voucherToEdit?: Voucher) => {
    setVoucherModalType(type);
    setEditingVoucher(voucherToEdit || null);
    setIsVoucherModalOpen(true);
  };

  const closeVoucherModal = () => {
    setIsVoucherModalOpen(false);
    setEditingVoucher(null);
  };

  const openMasterModal = (type: 'ledger' | 'stockItem') => {
    setMasterModalType(type);
    setIsMasterModalOpen(true);
  };

  const closeMasterModal = () => {
    setIsMasterModalOpen(false);
  };

  const saveVoucher = async (vch: Voucher) => {
    if (!data) return;

    const existingIndex = data.vouchers.findIndex(v => v.id === vch.id);
    let updatedVouchers: Voucher[];

    if (existingIndex >= 0) {
      updatedVouchers = [...data.vouchers];
      updatedVouchers[existingIndex] = vch;
    } else {
      updatedVouchers = [vch, ...data.vouchers];
    }

    // Update stock item quantities if stock entries present
    const updatedStockItems = [...data.stockItems];
    if (vch.stockEntries && vch.stockEntries.length > 0) {
      for (const se of vch.stockEntries) {
        const itemIdx = updatedStockItems.findIndex(i => i.id === se.itemId);
        if (itemIdx >= 0) {
          const item = { ...updatedStockItems[itemIdx] };
          if (vch.voucherType === 'Sales') {
            item.currentQty = Math.max(0, item.currentQty - se.qty);
          } else if (vch.voucherType === 'Purchase') {
            item.currentQty = item.currentQty + se.qty;
          }
          updatedStockItems[itemIdx] = item;
        }
      }
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'VOUCHER',
      entityName: `${vch.voucherType} ${vch.voucherNumber}`,
      details: `${vch.voucherType} for ${vch.totalAmountPaise / 100} to ${vch.partyName || 'Ledgers'}`
    };

    const newData: FullBackupData = {
      ...data,
      vouchers: updatedVouchers,
      stockItems: updatedStockItems,
      auditLogs: [log, ...data.auditLogs]
    };

    await updateStateAndPersist(newData);
    closeVoucherModal();
  };

  const deleteVoucher = async (id: string) => {
    if (!data) return;
    const vch = data.vouchers.find(v => v.id === id);
    const updatedVouchers = data.vouchers.filter(v => v.id !== id);

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: 'DELETE',
      entityType: 'VOUCHER',
      entityName: vch ? `${vch.voucherType} ${vch.voucherNumber}` : id,
      details: 'Voucher deleted'
    };

    const newData: FullBackupData = {
      ...data,
      vouchers: updatedVouchers,
      auditLogs: [log, ...data.auditLogs]
    };

    await updateStateAndPersist(newData);
  };

  const saveLedger = async (ledger: Ledger) => {
    if (!data) return;
    const existingIndex = data.ledgers.findIndex(l => l.id === ledger.id);
    let updatedLedgers: Ledger[];

    if (existingIndex >= 0) {
      updatedLedgers = [...data.ledgers];
      updatedLedgers[existingIndex] = ledger;
    } else {
      updatedLedgers = [...data.ledgers, ledger];
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'LEDGER',
      entityName: ledger.name,
      details: `Group: ${ledger.groupName || ledger.groupId}`
    };

    const newData: FullBackupData = {
      ...data,
      ledgers: updatedLedgers,
      auditLogs: [log, ...data.auditLogs]
    };

    await updateStateAndPersist(newData);
    closeMasterModal();
  };

  const saveStockItem = async (item: StockItem) => {
    if (!data) return;
    const existingIndex = data.stockItems.findIndex(i => i.id === item.id);
    let updatedItems: StockItem[];

    if (existingIndex >= 0) {
      updatedItems = [...data.stockItems];
      updatedItems[existingIndex] = item;
    } else {
      updatedItems = [...data.stockItems, item];
    }

    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: existingIndex >= 0 ? 'UPDATE' : 'CREATE',
      entityType: 'STOCK_ITEM',
      entityName: item.name,
      details: `HSN: ${item.hsnCode}, GST: ${item.gstRatePercent}%`
    };

    const newData: FullBackupData = {
      ...data,
      stockItems: updatedItems,
      auditLogs: [log, ...data.auditLogs]
    };

    await updateStateAndPersist(newData);
    closeMasterModal();
  };

  const saveCompany = async (comp: Company) => {
    if (!data) return;
    const existingIndex = data.companies.findIndex(c => c.id === comp.id);
    let updatedCompanies: Company[];

    if (existingIndex >= 0) {
      updatedCompanies = [...data.companies];
      updatedCompanies[existingIndex] = comp;
    } else {
      updatedCompanies = [...data.companies, comp];
    }

    const newData: FullBackupData = {
      ...data,
      companies: updatedCompanies
    };

    await updateStateAndPersist(newData);
    setIsCompanyModalOpen(false);
  };

  const switchCompany = (companyId: string) => {
    if (!data) return;
    const found = data.companies.find(c => c.id === companyId);
    if (found) {
      const rest = data.companies.filter(c => c.id !== companyId);
      const newData: FullBackupData = {
        ...data,
        companies: [found, ...rest]
      };
      updateStateAndPersist(newData);
    }
  };

  const updatePluginSettings = async (settings: Partial<PluginSettings>) => {
    if (!data) return;
    const newSettings = { ...data.pluginSettings, ...settings };
    const newData: FullBackupData = {
      ...data,
      pluginSettings: newSettings
    };
    await updateStateAndPersist(newData);
  };

  const handleBackup = () => {
    if (!data) return;
    exportBackupFile(data);
  };

  const handleRestore = async (file: File) => {
    try {
      const restored = await importBackupFile(file);
      setData(restored);
      setIsVisualMode(restored.pluginSettings?.defaultVisualMode ?? true);
      alert('Backup restored successfully!');
    } catch (err: any) {
      alert(`Error restoring backup: ${err.message}`);
    }
  };

  const handleResetDemo = async () => {
    if (confirm('Are you sure you want to reset all data back to the demo company? Any custom entries will be replaced.')) {
      const fresh = await resetDatabaseToDemo();
      setData(fresh);
      setIsVisualMode(true);
      setActiveView('dashboard');
    }
  };

  return (
    <AppContext.Provider
      value={{
        data,
        activeCompany,
        ledgers,
        groups,
        units,
        stockItems,
        vouchers,
        pluginSettings,
        auditLogs,
        loading,

        activeView,
        setActiveView,
        isVisualMode,
        setIsVisualMode,
        currentDate,
        setCurrentDate,

        isVoucherModalOpen,
        voucherModalType,
        editingVoucher,
        openVoucherModal,
        closeVoucherModal,

        isMasterModalOpen,
        masterModalType,
        openMasterModal,
        closeMasterModal,

        isGoToModalOpen,
        setIsGoToModalOpen,
        isDateModalOpen,
        setIsDateModalOpen,
        isShortcutsModalOpen,
        setIsShortcutsModalOpen,
        isCompanyModalOpen,
        setIsCompanyModalOpen,

        printVoucher,
        setPrintVoucher,
        printMode,
        setPrintMode,

        saveVoucher,
        deleteVoucher,
        saveLedger,
        saveStockItem,
        saveCompany,
        switchCompany,
        updatePluginSettings,
        handleBackup,
        handleRestore,
        handleResetDemo
      }}
    >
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
