import { useState, useEffect } from 'react';
import { 
  FullBackupData, 
  Company, 
  Ledger, 
  StockItem, 
  Voucher, 
  PluginSettings, 
  AuditLog, 
  AccountGroup, 
  Unit 
} from '../types';
import { 
  loadApplicationData, 
  loadDataSync,
  exportBackupFile, 
  importBackupFile, 
  resetDatabaseToDemo 
} from '../services/storage';
import { generateId } from '../utils/formatters';
import { UIStateReturn } from './useUIState';
import { 
  syncVoucherToDb, 
  syncCancelVoucherToDb, 
  syncLedgerToDb, 
  syncStockItemToDb, 
  syncCompanyToDb 
} from './dbSync';

export function useDataContext(uiState: UIStateReturn) {
  const [data, setData] = useState<FullBackupData>(() => loadDataSync());
  const [loading, setLoading] = useState<boolean>(false);

  const refreshData = async () => {
    try {
      setLoading(true);
      const loaded = await loadApplicationData();
      if (loaded) setData(loaded);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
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

  const saveVoucher = async (vch: Voucher) => {
    if (!data) return;

    // 1. Sync through engine to SQLite (Rule 7)
    await syncVoucherToDb(vch);

    // 2. Refresh local state
    const existingIndex = data.vouchers.findIndex(v => v.id === vch.id);
    let updatedVouchers: Voucher[];

    if (existingIndex >= 0) {
      updatedVouchers = [...data.vouchers];
      updatedVouchers[existingIndex] = vch;
    } else {
      updatedVouchers = [vch, ...data.vouchers];
    }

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

    setData({
      ...data,
      vouchers: updatedVouchers,
      stockItems: updatedStockItems,
      auditLogs: [log, ...data.auditLogs]
    });

    uiState.closeVoucherModal();
  };

  const deleteVoucher = async (id: string) => {
    if (!data) return;
    const vch = data.vouchers.find(v => v.id === id);

    // Cancel in SQLite (Rule 6)
    await syncCancelVoucherToDb(id, 'User cancelled voucher');

    const updatedVouchers = data.vouchers.filter(v => v.id !== id);
    const log: AuditLog = {
      id: generateId('log'),
      companyId: activeCompany?.id || '',
      timestamp: new Date().toISOString(),
      action: 'DELETE',
      entityType: 'VOUCHER',
      entityName: vch ? `${vch.voucherType} ${vch.voucherNumber}` : id,
      details: 'Voucher cancelled'
    };

    setData({
      ...data,
      vouchers: updatedVouchers,
      auditLogs: [log, ...data.auditLogs]
    });
  };

  const saveLedger = async (ledger: Ledger) => {
    if (!data) return;

    // Sync to SQLite
    await syncLedgerToDb(ledger);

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

    setData({
      ...data,
      ledgers: updatedLedgers,
      auditLogs: [log, ...data.auditLogs]
    });

    uiState.closeMasterModal();
  };

  const saveStockItem = async (item: StockItem) => {
    if (!data) return;

    // Sync to SQLite
    await syncStockItemToDb(item);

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

    setData({
      ...data,
      stockItems: updatedItems,
      auditLogs: [log, ...data.auditLogs]
    });

    uiState.closeMasterModal();
  };

  const saveCompany = async (comp: Company) => {
    if (!data) return;

    // Sync to SQLite
    await syncCompanyToDb(comp);

    const existingIndex = data.companies.findIndex(c => c.id === comp.id);
    let updatedCompanies: Company[];

    if (existingIndex >= 0) {
      updatedCompanies = [...data.companies];
      updatedCompanies[existingIndex] = comp;
    } else {
      updatedCompanies = [comp, ...data.companies];
    }

    setData({
      ...data,
      companies: updatedCompanies
    });

    uiState.setIsCompanyModalOpen(false);
  };

  const switchCompany = (_companyId: string) => {
    // In SQLite architecture, company switching is handled via db:openCompany
  };

  const updatePluginSettings = async (settings: Partial<PluginSettings>) => {
    if (!data) return;
    setData({
      ...data,
      pluginSettings: { ...data.pluginSettings, ...settings }
    });
  };

  const handleBackup = () => {
    if (data) exportBackupFile(data);
  };

  const handleRestore = async (file: File) => {
    const restored = await importBackupFile(file);
    setData(restored);
  };

  const handleResetDemo = async () => {
    const initial = await resetDatabaseToDemo();
    setData(initial);
  };

  return {
    data,
    loading,
    activeCompany,
    ledgers,
    groups,
    units,
    stockItems,
    vouchers,
    pluginSettings,
    auditLogs,
    saveVoucher,
    deleteVoucher,
    saveLedger,
    saveStockItem,
    saveCompany,
    switchCompany,
    updatePluginSettings,
    handleBackup,
    handleRestore,
    handleResetDemo,
    refreshData
  };
}
