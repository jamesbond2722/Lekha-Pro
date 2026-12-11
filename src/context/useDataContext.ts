import { useState, useEffect } from 'react';
import {
  FullBackupData,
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
import { useCompanySwitching } from './useCompanySwitching';
import { DEFAULT_PLUGIN_SETTINGS } from '../config/defaults';
import { COMPANY_PREF_KEYS } from '../types/settingsAndBackupTypes';
import { getDbBridge } from '../services/dbBridge';
import { loadCompanyPeriod } from '../services/companyPeriodService';
import { clampDateToCompanyFy, getTodayIsoString } from '../utils/formatters';

export interface RecentCompanyEntry {
  id: string;
  name: string;
  filePath: string;
  fileName: string;
  gstin: string | null;
  state: string | null;
  financialYearStart: string | null;
  financialYearEnd: string | null;
  readable: boolean;
  hasPassword?: boolean;
  passwordHint?: string | null;
  lastOpenedAt: string | null;
  exists: boolean;
}

export function useDataContext(uiState: UIStateReturn) {
  const [data, setData] = useState<FullBackupData>(() => loadDataSync());
  const [recentCompanies, setRecentCompanies] = useState<RecentCompanyEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !loadDataSync().companies.length);
  const [backendError, setBackendError] = useState<string | null>(null);

  const loadRecentCompanies = async () => {
    try {
      const db = getDbBridge();
      if (!db?.listRecentCompanies) return;
      const res = await db.listRecentCompanies();
      if (res?.success && Array.isArray(res.companies)) {
        setRecentCompanies(res.companies);
      }
    } catch {
      // Non-fatal: switcher still reads folder companies directly.
    }
  };

  const refreshData = async () => {
    try {
      setLoading(true);
      setBackendError(null);
      const appData = await loadApplicationData();
      setData(appData);
      const loadedCompany = appData.companies[0];
      if (loadedCompany) {
        const companyKey = loadedCompany.filePath || loadedCompany.id;
        const savedPeriod = await loadCompanyPeriod(companyKey);
        const rawDate = savedPeriod?.currentDate || getTodayIsoString();
        const clampedDate = clampDateToCompanyFy(
          rawDate,
          loadedCompany.financialYearStart,
          loadedCompany.financialYearEnd
        );
        uiState.setCurrentDate(clampedDate);
        uiState.setPeriod(savedPeriod?.periodFrom || null, savedPeriod?.periodTo || null);
      }
      await loadRecentCompanies();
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

  useEffect(() => {
    const onLockCompany = () => {
      void closeCompany();
    };
    window.addEventListener('lekhapro_lock_active_company', onLockCompany);
    return () => window.removeEventListener('lekhapro_lock_active_company', onLockCompany);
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
    () => {
      // VoucherSavedPrompt lets the user Print, start New, or Close cleanly without premature close/discard popup.
    }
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

  const {
    saveCompany,
    switchCompany,
    switchCompanyError,
    clearSwitchCompanyError,
    pendingCompanyAuth,
    switchAuthBusy,
    submitCompanyAuth,
    cancelCompanyAuth,
    closeCompany,
    deleteCompany
  } = useCompanySwitching({
    data,
    setData,
    recentCompanies,
    loadRecentCompanies,
    refreshData,
    uiState
  });

  useEffect(() => {
    const api = (window as {
      electronAPI?: { onOpenCompanyFile?: (cb: (filePath: string) => void) => () => void };
    }).electronAPI;
    if (!api?.onOpenCompanyFile) return;
    return api.onOpenCompanyFile((filePath: string) => {
      if (filePath) {
        void switchCompany(filePath);
      }
    });
  }, []);

  const updatePluginSettings = async (settings: Partial<PluginSettings>) => {
    if (!data) return;
    const merged = { ...data.pluginSettings, ...settings };
    setData({
      ...data,
      pluginSettings: merged
    });
    const companySet = new Set<string>(COMPANY_PREF_KEYS);
    const companyPatch: Record<string, unknown> = {};
    const appPatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(settings)) {
      if (companySet.has(k)) companyPatch[k] = v;
      else appPatch[k] = v;
    }

    const db = getDbBridge();
    if (Object.keys(companyPatch).length > 0 && db?.setCompanyPrefs) {
      try {
        await db.setCompanyPrefs(companyPatch);
      } catch (err) {
        console.error('Failed to save company preferences:', err);
      }
    }
    if (Object.keys(appPatch).length > 0 && db?.setAppSetting) {
      try {
        const appOnly = { ...merged } as Record<string, unknown>;
        for (const k of COMPANY_PREF_KEYS) delete appOnly[k];
        await db.setAppSetting('f12_config', JSON.stringify(appOnly));
      } catch (err) {
        console.error('Failed to save F12 configuration:', err);
      }
    }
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
    switchCompanyError,
    clearSwitchCompanyError,
    pendingCompanyAuth,
    switchAuthBusy,
    submitCompanyAuth,
    cancelCompanyAuth,
    closeCompany,
    deleteCompany,
    recentCompanies,
    updatePluginSettings,
    handleBackup,
    handleRestore,
    refreshData,
    backendError
  };
}
