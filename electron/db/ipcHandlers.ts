import { ipcMain, app } from 'electron';
import { getCompanyDb, runInCompanyTransaction } from './dbManager';
import { executeNamedQuery } from './queries';
import { postVoucher, cancelVoucher } from '../engine/postVoucher';
import { calculatePartnerAllocations, postProfitAllocationVouchers } from '../engine/profitAllocation';
import { registerReportIpcHandlers } from './reportHandlers';
import { registerAuthIpcHandlers } from './authHandlers';
import { registerCompanyIpcHandlers } from './companyIpcHandlers';
import { registerBackupIpcHandlers } from './backupHandlers';
import { registerBackupExtrasIpcHandlers } from './backupExtrasHandlers';
import { registerTallyImportHandlers } from './tallyImportHandlers';
import { registerExportHandlers } from './exportHandlers';
import { registerPrintHandlers } from './printHandlers';
import { registerCompanyPrefsHandlers } from './companyPrefsHandlers';
import { requirePermission } from '../engine/auth/session';
import { checkVoucherFeatureGate } from '../engine/vouchers/voucherFeatureGate';
import { permissionForQuery } from '../engine/auth/queryPermissions';

export function registerDbIpcHandlers(): void {
  // 0–2. Company file lifecycle, recent list, open/create/close
  registerCompanyIpcHandlers();

  // 3. Named Query Dispatcher
  ipcMain.handle('db:query', async (_event, { queryName, params }) => {
    try {
      const neededPermission = permissionForQuery(queryName);
      if (neededPermission) requirePermission(neededPermission);
      const db = getCompanyDb();
      const data = await executeNamedQuery(db, queryName, params);
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 4. Run Transaction (accepts guarded named query operations array)
  ipcMain.handle('db:runInTransaction', async (_event, operations) => {
    try {
      requirePermission('voucher.create');
      if (!Array.isArray(operations)) {
        throw new Error('Transaction operations must be an array of { queryName, params }.');
      }
      for (const op of operations) {
        const p = permissionForQuery(op?.queryName);
        if (p) requirePermission(p);
      }
      const res = runInCompanyTransaction((db) =>
        operations.map((op: any) => executeNamedQuery(db, op.queryName, op.params))
      );
      return { success: true, results: res };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 5. System diagnostics
  ipcMain.handle('diagnostics:get', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const currentDb = getCompanyDb();
      let schemaVersion = 0;
      let migrationsCount = 0;
      if (currentDb) {
        try {
          const row = currentDb.prepare('PRAGMA user_version').get() as any;
          schemaVersion = row?.user_version || 0;
          const migRow = currentDb.prepare('SELECT count(*) as count FROM schema_migrations').get() as any;
          migrationsCount = migRow?.count || 0;
        } catch {
          // Table may not exist yet
        }
      }
      return {
        success: true,
        appVersion: app ? app.getVersion() : '1.0.0',
        electronVersion: process.versions.electron || 'unknown',
        nodeVersion: process.versions.node,
        platform: process.platform,
        dbOpen: !!currentDb,
        schemaVersion,
        migrationsCount,
        userDataPath: userData
      };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 6. Engine Posting & Cancellation
  ipcMain.handle('engine:calculateProfitAllocation', async (_event, options) => {
    try {
      requirePermission('report.pnl');
      return { success: true, data: calculatePartnerAllocations(getCompanyDb(), options) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postProfitAllocation', async (_event, params) => {
    try {
      requirePermission('voucher.create');
      return postProfitAllocationVouchers(getCompanyDb(), params);
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postVoucher', async (_event, voucherInput) => {
    try {
      const session = requirePermission('voucher.create');
      // The real signed-in user is stored, never a name typed by a screen.
      const db = getCompanyDb();
      const blocked = checkVoucherFeatureGate(db, voucherInput);
      if (blocked) return { success: false, error: blocked };
      return postVoucher(db, { ...voucherInput, performedBy: session.userId });
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:cancelVoucher', async (_event, payload) => {
    try {
      const session = requirePermission('voucher.cancel');
      return cancelVoucher(getCompanyDb(), payload.voucherId, payload.reason, session.userId);
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // Register sign-in and user-management handlers
  registerAuthIpcHandlers();

  // Register all report & backup IPC handlers
  registerReportIpcHandlers();
  registerBackupIpcHandlers();
  registerBackupExtrasIpcHandlers();
  registerTallyImportHandlers();
  registerExportHandlers();
  registerPrintHandlers();
  registerCompanyPrefsHandlers();
}
