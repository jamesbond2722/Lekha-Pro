import { ipcMain } from 'electron';
import { getCompanyDb } from './dbManager';
import { getCompanyPrefs, mergeCompanyPrefs } from '../engine/companyPrefsEngine';
import { ensureRoundOffLedger, ensureTcsPayableLedger } from '../engine/defaultLedgers';
import { verifyImportedBooks } from '../engine/importVerificationEngine';

export function registerCompanyPrefsHandlers(): void {
  ipcMain.handle('companyPrefs:get', () => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: true, prefs: {} };
      return { success: true, prefs: getCompanyPrefs(db) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not load company preferences.' };
    }
  });

  ipcMain.handle('companyPrefs:set', (_event, patch?: Record<string, unknown>) => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: false, error: 'No active company database open.' };
      const prefs = mergeCompanyPrefs(db, patch || {});
      return { success: true, prefs };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not save company preferences.' };
    }
  });

  ipcMain.handle('defaultLedgers:ensureRoundOff', () => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: false, error: 'No active company database open.' };
      return { success: true, ledgerId: ensureRoundOffLedger(db) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not ensure Round Off ledger.' };
    }
  });

  ipcMain.handle('defaultLedgers:ensureTcsPayable', () => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: false, error: 'No active company database open.' };
      return { success: true, ledgerId: ensureTcsPayableLedger(db) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not ensure TCS Payable ledger.' };
    }
  });

  ipcMain.handle('import:verifyBooks', () => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: false, error: 'No active company database open.' };
      return { success: true, data: verifyImportedBooks(db) };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not verify books.' };
    }
  });
}
