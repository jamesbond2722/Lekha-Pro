import { ipcMain, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { 
  openCompanyDatabase, 
  closeCompanyDatabase, 
  getCompanyDb, 
  runInCompanyTransaction,
  getActiveCompanyPath
} from './dbManager';
import { executeNamedQuery } from './queries';
import { seedCompanyDatabase, CreateCompanyOptions } from './queries/companySeeder';
import { postVoucher, cancelVoucher } from '../engine/postVoucher';
import { calculatePartnerAllocations, postProfitAllocationVouchers } from '../engine/profitAllocation';
import { getAssetPath } from './assetPaths';
import { registerReportIpcHandlers } from './reportHandlers';
import { buildSampleCompany } from '../engine/sample/sampleCompanyBuilder';

export function registerDbIpcHandlers(): void {
  // 0. List all existing company files
  ipcMain.handle('db:listCompanies', async () => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const companiesDir = path.join(userData, 'companies');
      if (!fs.existsSync(companiesDir)) {
        return { success: true, companies: [] };
      }
      const files = fs.readdirSync(companiesDir).filter((f) => f.endsWith('.lekha'));
      const list = files.map((file) => {
        const fullPath = path.join(companiesDir, file);
        return {
          id: file,
          name: file.replace(/\.lekha$/, '').replace(/_/g, ' '),
          filePath: fullPath,
          fileName: file,
        };
      });
      return { success: true, companies: list };
    } catch (err: any) {
      return { success: false, companies: [], error: err?.message || String(err) };
    }
  });

  // 0b. Get default company (active, last-used, or first available)
  ipcMain.handle('db:getDefaultCompanyPath', async () => {
    try {
      const active = getActiveCompanyPath();
      if (active && fs.existsSync(active)) {
        return { success: true, filePath: active };
      }
      const userData = app ? app.getPath('userData') : process.cwd();
      const lastActiveFile = path.join(userData, 'last_company.txt');
      if (fs.existsSync(lastActiveFile)) {
        const lastPath = fs.readFileSync(lastActiveFile, 'utf8').trim();
        if (lastPath && fs.existsSync(lastPath)) {
          return { success: true, filePath: lastPath };
        }
      }
      const companiesDir = path.join(userData, 'companies');
      if (fs.existsSync(companiesDir)) {
        const files = fs.readdirSync(companiesDir).filter((f) => f.endsWith('.lekha'));
        if (files.length > 0) {
          return { success: true, filePath: path.join(companiesDir, files[0]) };
        }
      }
      return { success: true, filePath: null };
    } catch (err: any) {
      return { success: false, filePath: null, error: err?.message || String(err) };
    }
  });

  // 0c. Native open file dialog for .lekha company files
  ipcMain.handle('db:browseCompanyFile', async () => {
    try {
      const { dialog } = require('electron');
      const res = await dialog.showOpenDialog({
        title: 'Open LekhaPro Company File (.lekha)',
        filters: [{ name: 'LekhaPro Company File', extensions: ['lekha'] }],
        properties: ['openFile']
      });
      if (!res.canceled && res.filePaths.length > 0) {
        return { success: true, filePath: res.filePaths[0] };
      }
      return { success: false, canceled: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 1. Open company database file (.lekha)
  ipcMain.handle('db:openCompany', async (_event, filePath: string) => {
    try {
      const migrationsDir = getAssetPath('migrations');
      const res = openCompanyDatabase(filePath, migrationsDir);
      if (res.success) {
        try {
          const userData = app ? app.getPath('userData') : process.cwd();
          fs.writeFileSync(path.join(userData, 'last_company.txt'), filePath, 'utf8');
        } catch {}
      }
      return res;
    } catch (err: any) {
      return { success: false, filePath, version: 0, error: err?.message || String(err) };
    }
  });

  // 1b. Create new company using atomic seeder
  ipcMain.handle('db:createCompany', async (_event, options: CreateCompanyOptions) => {
    try {
      const userData = app ? app.getPath('userData') : process.cwd();
      const filename = `${options.companyName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}.lekha`;
      const targetPath = options.filePath || path.join(userData, 'companies', filename);
      const templatesDir = getAssetPath('templates');
      const migrationsDir = getAssetPath('migrations');

      const seedRes = seedCompanyDatabase({
        ...options,
        filePath: targetPath,
        templatesDir,
        migrationsDir,
      });

      const openRes = openCompanyDatabase(targetPath, migrationsDir);
      if (openRes.success) {
        try {
          fs.writeFileSync(path.join(userData, 'last_company.txt'), targetPath, 'utf8');
        } catch {}
      }
      return { success: true, filePath: targetPath, openRes, seedRes };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 1c. Create 50-voucher realistic sample company
  ipcMain.handle('db:createSampleCompany', async (_event) => {
    const res = buildSampleCompany();
    if (res.success && res.filePath) {
      try {
        const userData = app ? app.getPath('userData') : process.cwd();
        fs.writeFileSync(path.join(userData, 'last_company.txt'), res.filePath, 'utf8');
      } catch {}
    }
    return res;
  });

  // 1d. Get available entity registry
  ipcMain.handle('db:getEntityRegistry', async () => {
    try {
      const regPath = path.join(getAssetPath('templates'), 'entity_registry.json');
      if (!fs.existsSync(regPath)) {
        return { success: false, error: 'Entity registry not found on disk' };
      }
      const raw = fs.readFileSync(regPath, 'utf8');
      return { success: true, data: JSON.parse(raw) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 2. Close current company
  ipcMain.handle('db:closeCompany', async () => {
    try {
      closeCompanyDatabase();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 3. Named Query Dispatcher
  ipcMain.handle('db:query', async (_event, { queryName, params }) => {
    try {
      const db = getCompanyDb();
      const data = executeNamedQuery(db, queryName, params);
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 4. Run Transaction
  ipcMain.handle('db:runInTransaction', async (_event, operations) => {
    try {
      const res = runInCompanyTransaction(operations);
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
        userDataPath: userData,
      };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 6. Engine Posting & Cancellation
  ipcMain.handle('engine:calculateProfitAllocation', async (_event, options) => {
    try {
      return { success: true, data: calculatePartnerAllocations(getCompanyDb(), options) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postProfitAllocation', async (_event, params) => {
    try {
      return postProfitAllocationVouchers(getCompanyDb(), params);
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postVoucher', async (_event, voucherInput) => {
    try {
      return postVoucher(getCompanyDb(), voucherInput);
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:cancelVoucher', async (_event, payload) => {
    try {
      return cancelVoucher(getCompanyDb(), payload.voucherId, payload.reason, payload.performedBy);
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // Register all report IPC handlers
  registerReportIpcHandlers();
}
