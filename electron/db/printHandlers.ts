import { ipcMain } from 'electron';
import { getCompanyDb } from './dbManager';
import { getPrintDefaults, savePrintDefaults } from '../engine/printDefaultsEngine';
import { getSession } from '../engine/auth/session';

export function registerPrintHandlers(): void {
  ipcMain.handle('print:getDefaults', (_event, profile?: string) => {
    try {
      const db = getCompanyDb();
      if (!db) return { success: true, config: {} };
      const config = getPrintDefaults(db, profile);
      return { success: true, config };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Could not load print defaults.' };
    }
  });

  ipcMain.handle(
    'print:saveDefaults',
    (_event, payload?: { profile?: string; config?: Record<string, unknown> | null }) => {
      try {
        const db = getCompanyDb();
        if (!db) return { success: false, error: 'No active company database open.' };
        const profile = payload?.profile || 'taxInvoice';
        const config = payload?.config === undefined ? {} : payload.config;
        const user = getSession()?.username || 'Accountant';
        const result = savePrintDefaults(db, profile, config, user);
        return { success: true, defaults: result.defaults };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Could not save print defaults.' };
      }
    }
  );
}
