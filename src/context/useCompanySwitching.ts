import { useState } from 'react';
import { Company, FullBackupData } from '../types';
import { getDbBridge, requireDbBridge } from '../services/dbBridge';
import { resetApplicationData } from '../services/storage';
import { UIStateReturn } from './useUIState';
import { syncCompanyToDb } from './dbSync';
import { clearTabMemory } from '../shared/tabViewMemory';
import type { RecentCompanyEntry } from './useDataContext';

export interface PendingCompanyAuthState {
  filePath: string;
  companyName: string;
  authMode?: 'company_credentials' | 'company_password' | 'user_account';
  passwordHint?: string | null;
  error: string | null;
}

/**
 * Handles saving company metadata, switching companies with target-company
 * re-authentication, and closing the open company cleanly.
 */
export function useCompanySwitching(params: {
  data: FullBackupData;
  setData: (d: FullBackupData) => void;
  recentCompanies: RecentCompanyEntry[];
  loadRecentCompanies: () => Promise<void>;
  refreshData: () => Promise<void>;
  uiState: UIStateReturn;
}) {
  const { data, setData, recentCompanies, loadRecentCompanies, refreshData, uiState } = params;
  const [switchCompanyError, setSwitchCompanyError] = useState<string | null>(null);
  const [pendingCompanyAuth, setPendingCompanyAuth] = useState<PendingCompanyAuthState | null>(null);
  const [switchAuthBusy, setSwitchAuthBusy] = useState(false);

  const resolveCompanyTargetPath = (companyIdOrPath: string): string => {
    if (companyIdOrPath.includes('/') || companyIdOrPath.includes('\\')) return companyIdOrPath;
    const found = data?.companies.find(
      (c) => c.id === companyIdOrPath || c.fileName === companyIdOrPath
    );
    return found?.filePath || companyIdOrPath;
  };

  const finishCompanyOpen = async () => {
    setPendingCompanyAuth(null);
    setSwitchCompanyError(null);
    clearTabMemory();
    uiState.closeMasterModal();
    uiState.setIsGoToModalOpen(false);
    uiState.setIsDateModalOpen(false);
    uiState.setIsPeriodModalOpen(false);
    uiState.setIsShortcutsModalOpen(false);
    uiState.setIsExitConfirmOpen(false);
    uiState.setIsCompanyModalOpen(false);
    uiState.resetTabs();
    uiState.voucherDraft.resetDraft('Sales');
    uiState.setPeriod(null, null);
    window.dispatchEvent(new CustomEvent('lekhapro_refresh_session'));
    await refreshData();
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const saveCompany = async (comp: Company) => {
    if (!data) return;
    await syncCompanyToDb(comp);
    const existingIndex = data.companies.findIndex((c) => c.id === comp.id);
    const updatedCompanies =
      existingIndex >= 0
        ? data.companies.map((c, idx) => (idx === existingIndex ? comp : c))
        : [comp, ...data.companies];
    setData({ ...data, companies: updatedCompanies });
    uiState.setIsCompanyModalOpen(false);
  };

  const switchCompany = async (companyIdOrPath: string): Promise<boolean> => {
    try {
      const db = requireDbBridge();
      const targetPath = resolveCompanyTargetPath(companyIdOrPath);
      setSwitchCompanyError(null);
      const res = await db.openCompany(targetPath);
      if (!res?.success) {
        if (res?.requiresAuth) {
          const fallbackName =
            data?.companies.find((c) => c.filePath === targetPath || c.id === companyIdOrPath)?.name ||
            recentCompanies.find((r) => r.filePath === targetPath)?.name ||
            targetPath.split(/[/\\]/).pop() ||
            'Company';
          setPendingCompanyAuth({
            filePath: targetPath,
            companyName: res.companyName || fallbackName,
            authMode: res.authMode || 'user_account',
            passwordHint: res.passwordHint || null,
            error: null
          });
          return false;
        }
        throw new Error(res?.error || `Could not open the company file at ${targetPath}.`);
      }
      await finishCompanyOpen();
      return true;
    } catch (err: any) {
      console.error('Failed to switch company:', err);
      setSwitchCompanyError(err?.message || String(err));
      return false;
    }
  };

  const submitCompanyAuth = async (username: string, password: string): Promise<boolean> => {
    if (!pendingCompanyAuth) return false;
    setSwitchAuthBusy(true);
    try {
      const db = requireDbBridge();
      const res = await db.openCompany({
        filePath: pendingCompanyAuth.filePath,
        username: pendingCompanyAuth.authMode === 'company_password' ? undefined : username,
        password
      });
      if (!res?.success) {
        setPendingCompanyAuth((prev) =>
          prev ? { ...prev, error: res?.error || 'Sign-in failed for this company.' } : null
        );
        return false;
      }
      await finishCompanyOpen();
      return true;
    } catch (err: any) {
      setPendingCompanyAuth((prev) =>
        prev ? { ...prev, error: err?.message || String(err) } : null
      );
      return false;
    } finally {
      setSwitchAuthBusy(false);
    }
  };

  const closeCompany = async (): Promise<void> => {
    try {
      const db = getDbBridge();
      if (!db?.closeCompany) throw new Error('Database bridge unavailable');
      const res = await db.closeCompany();
      if (!res?.success) {
        throw new Error(res?.error || 'Could not close the open company.');
      }
      clearTabMemory();
      uiState.resetTabs();
      uiState.voucherDraft.resetDraft('Sales');
      uiState.setPeriod(null, null);
      uiState.setIsCompanyModalOpen(false);
      setData(resetApplicationData());
      window.dispatchEvent(new CustomEvent('lekhapro_refresh_session'));
      await loadRecentCompanies();
    } catch (err: any) {
      console.error('Failed to close company:', err);
      setSwitchCompanyError(err?.message || String(err));
    }
  };

  const deleteCompany = async (
    filePath: string,
    mode: 'remove_recent' | 'trash' | 'permanent',
    password?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const db = getDbBridge();
      if (!db?.deleteCompany) throw new Error('Deleting companies is only available in the desktop app.');
      const res = await db.deleteCompany({ filePath, mode, password });
      if (!res?.success) {
        return { success: false, error: res?.error || 'Could not delete this company.' };
      }
      if (res.wasActive) {
        uiState.jumpToHome();
        uiState.setIsCompanyModalOpen(false);
        setData(resetApplicationData());
      } else {
        await refreshData();
      }
      await loadRecentCompanies();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  };

  return {
    saveCompany,
    switchCompany,
    switchCompanyError,
    clearSwitchCompanyError: () => setSwitchCompanyError(null),
    pendingCompanyAuth,
    switchAuthBusy,
    submitCompanyAuth,
    cancelCompanyAuth: () => setPendingCompanyAuth(null),
    closeCompany,
    deleteCompany
  };
}
