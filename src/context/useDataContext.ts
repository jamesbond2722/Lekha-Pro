import { useState, useEffect } from 'react';
import { 
  FullBackupData, 
  Company, 
  PluginSettings 
} from '../types';
import { 
  loadApplicationData, 
  loadDataSync
} from '../services/storage';
import { UIStateReturn } from './useUIState';
import { useBackupActions } from './useBackupActions';
import { useVoucherActions } from './useVoucherActions';
import { useMasterActions } from './useMasterActions';
import { syncCompanyToDb } from './dbSync';
import { DEFAULT_PLUGIN_SETTINGS } from '../config/defaults';
import { requireDbBridge } from '../services/dbBridge';

export function useDataContext(uiState: UIStateReturn) {
  const [data, setData] = useState<FullBackupData>(() => loadDataSync());
  const [loading, setLoading] = useState<boolean>(false);
  const [backendError, setBackendError] = useState<string | null>(null);

  const refreshData = async () => {
    try {
      setLoading(true);
      setBackendError(null);
      const appData = await loadApplicationData();
      setData(appData);
    } catch (err: any) {
      console.error('Failed to load fresh SQLite data:', err);
      setBackendError(err.message || String(err));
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
  const stockGroups = data?.stockGroups || [];
  const categories = data?.categories || [];
  const godowns = data?.godowns || [];
  const units = data?.units || [];
  const stockItems = data?.stockItems || [];
  const vouchers = data?.vouchers || [];
  const pluginSettings = data?.pluginSettings || { ...DEFAULT_PLUGIN_SETTINGS };
  const auditLogs = data?.auditLogs || [];

  const { saveVoucher, deleteVoucher } = useVoucherActions(
    data,
    setData,
    activeCompany,
    uiState.closeVoucherModal
  );

  const {
    saveLedger,
    deleteLedger,
    saveGroup,
    deleteGroup,
    saveStockItem,
    deleteStockItem,
    saveStockGroup,
    deleteStockGroup,
    saveCategory,
    deleteCategory,
    saveUnit,
    deleteUnit,
    saveGodown,
    deleteGodown,
    saveItemGodownBalances
  } = useMasterActions(
    data,
    setData,
    activeCompany,
    uiState.closeMasterModal
  );

  const saveCompany = async (comp: Company) => {
    if (!data) return;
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

  const switchCompany = async (companyIdOrPath: string): Promise<boolean> => {
    try {
      const db = requireDbBridge();
      let targetPath = companyIdOrPath;
      if (!targetPath.includes('/') && !targetPath.includes('\\')) {
        const found = data?.companies.find(c => c.id === companyIdOrPath || c.fileName === companyIdOrPath);
        if (found?.filePath) {
          targetPath = found.filePath;
        }
      }
      const res = await db.openCompany(targetPath);
      if (!res?.success) {
        throw new Error(res?.error || `Could not open the company file at ${targetPath}.`);
      }
      await refreshData();
      uiState.setIsCompanyModalOpen(false);
      return true;
    } catch (err: any) {
      console.error('Failed to switch company:', err);
      setBackendError(err?.message || String(err));
      return false;
    }
  };

  const updatePluginSettings = async (settings: Partial<PluginSettings>) => {
    if (!data) return;
    setData({
      ...data,
      pluginSettings: { ...data.pluginSettings, ...settings }
    });
  };

  const { handleBackup, handleRestore } = useBackupActions(data, setData);

  return {
    data,
    loading,
    activeCompany,
    ledgers,
    groups,
    stockGroups,
    categories,
    godowns,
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
    saveStockGroup,
    deleteStockGroup,
    saveCategory,
    deleteCategory,
    saveUnit,
    deleteUnit,
    saveGodown,
    deleteGodown,
    saveItemGodownBalances,
    saveStockItem,
    deleteStockItem,
    saveCompany,
    switchCompany,
    updatePluginSettings,
    handleBackup,
    handleRestore,
    refreshData,
    backendError
  };
}
