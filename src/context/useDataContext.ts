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
  getLekhaDb
} from '../services/storage';
import { generateId } from '../utils/formatters';
import { UIStateReturn } from './useUIState';
import { useBackupActions } from './useBackupActions';
import { useVoucherActions } from './useVoucherActions';
import { 
  syncLedgerToDb, 
  syncDeleteLedgerFromDb,
  syncDeleteGroupFromDb,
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

  const { saveVoucher, deleteVoucher } = useVoucherActions(
    data,
    setData,
    activeCompany,
    uiState.closeVoucherModal
  );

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

  const deleteLedger = async (id: string) => {
    if (!data) return;
    await syncDeleteLedgerFromDb(id);
    setData({
      ...data,
      ledgers: data.ledgers.filter(l => l.id !== id)
    });
  };

  const saveGroup = async (group: AccountGroup) => {
    if (!data) return;
    const db = getLekhaDb();
    if (db) {
      const existing = await db.query('group:getById', { id: group.id });
      const queryName = existing ? 'group:update' : 'group:insert';
      await db.query(queryName, {
        id: group.id,
        name: group.name,
        parent_group_id: group.parentGroupId || null,
        nature: group.nature,
        affects_gross_profit: group.affectsGrossProfit,
        fs_line_code: group.fsLineCode || null,
        maturity_class: group.maturityClass || 'NA'
      });
    }

    const existingIndex = data.groups.findIndex(g => g.id === group.id);
    let updatedGroups: AccountGroup[];
    if (existingIndex >= 0) {
      updatedGroups = [...data.groups];
      updatedGroups[existingIndex] = group;
    } else {
      updatedGroups = [...data.groups, group];
    }
    setData({
      ...data,
      groups: updatedGroups
    });
    uiState.closeMasterModal();
  };

  const deleteGroup = async (id: string) => {
    if (!data) return;
    await syncDeleteGroupFromDb(id);
    setData({
      ...data,
      groups: data.groups.filter(g => g.id !== id)
    });
  };

  const updatePluginSettings = async (settings: Partial<PluginSettings>) => {
    if (!data) return;
    setData({
      ...data,
      pluginSettings: { ...data.pluginSettings, ...settings }
    });
  };

  const { handleBackup, handleRestore, handleResetDemo } = useBackupActions(data, setData);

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
    deleteLedger,
    saveGroup,
    deleteGroup,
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
