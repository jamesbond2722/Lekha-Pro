import { ipcMain, app } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { 
  openCompanyDatabase, 
  closeCompanyDatabase, 
  getCompanyDb, 
  runInCompanyTransaction 
} from './dbManager';
import { executeNamedQuery } from './queries';
import { seedCompanyDatabase, CreateCompanyOptions } from './queries/companySeeder';
import {
  generateDayBookReport,
  generateTrialBalanceReport,
  generateProfitAndLossReport,
  generateBalanceSheetReport,
  generateStockSummaryReport,
  generateGstSummaryReport,
  generateIcaiBalanceSheetReport,
  generateIcaiProfitAndLossReport,
  generateCapitalAccountsNoteReport
} from '../engine/reports';
import { postVoucher, cancelVoucher } from '../engine/postVoucher';
import { calculatePartnerAllocations, postProfitAllocationVouchers } from '../engine/profitAllocation';

export function registerDbIpcHandlers(): void {
  // 0. Get standard local company path
  ipcMain.handle('db:getDefaultCompanyPath', async () => {
    try {
      const userData = app.getPath('userData');
      const companyPath = path.join(userData, 'companies', 'Apex_Infotech_Solutions.lekha');
      return { success: true, filePath: companyPath };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 1. Open company database file (.lekha)
  ipcMain.handle('db:openCompany', async (_event, filePath: string) => {
    try {
      const res = openCompanyDatabase(filePath);
      return res;
    } catch (err: any) {
      return { success: false, filePath, version: 0, error: err?.message || String(err) };
    }
  });

  // 1b. Create new company using atomic seeder
  ipcMain.handle('db:createCompany', async (_event, options: CreateCompanyOptions) => {
    try {
      const userData = app.getPath('userData');
      const filename = `${options.companyName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}.lekha`;
      const targetPath = options.filePath || path.join(userData, 'companies', filename);

      const templatesDir = path.resolve(__dirname, '../../electron/templates');
      const migrationsDir = path.resolve(__dirname, '../../electron/migrations');

      const seedRes = seedCompanyDatabase({
        ...options,
        filePath: targetPath,
        templatesDir,
        migrationsDir
      });

      const openRes = openCompanyDatabase(targetPath, migrationsDir);
      return { success: true, filePath: targetPath, openRes };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 1c. Get available entity registry
  ipcMain.handle('db:getEntityRegistry', async () => {
    try {
      const regPath = path.resolve(__dirname, '../../electron/templates/entity_registry.json');
      const data = JSON.parse(fs.readFileSync(regPath, 'utf8'));
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 2. Close active company database
  ipcMain.handle('db:closeCompany', async () => {
    try {
      return { success: closeCompanyDatabase() };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 3. Named Query invocation (No raw SQL strings)
  ipcMain.handle('db:query', async (_event, payload: { queryName: string; params?: any }) => {
    try {
      const db = getCompanyDb();
      const data = executeNamedQuery(db, payload.queryName, payload.params);
      return { success: true, data };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 4. Run multiple named operations inside a single atomic SQLite transaction
  ipcMain.handle(
    'db:runInTransaction',
    async (_event, operations: Array<{ queryName: string; params?: any }>) => {
      try {
        const results = runInCompanyTransaction((db) => {
          return operations.map((op) => executeNamedQuery(db, op.queryName, op.params));
        });
        return { success: true, results };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  // 5. Financial & Statutory Report Calculations
  ipcMain.handle('reports:dayBook', async (_event, filter) => {
    try {
      return { success: true, data: generateDayBookReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:trialBalance', async (_event, filter) => {
    try {
      return { success: true, data: generateTrialBalanceReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:pnl', async (_event, filter) => {
    try {
      return { success: true, data: generateProfitAndLossReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:balanceSheet', async (_event, filter) => {
    try {
      return { success: true, data: generateBalanceSheetReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:icaiBalanceSheet', async (_event, filter) => {
    try {
      return { success: true, data: generateIcaiBalanceSheetReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:icaiPnl', async (_event, filter) => {
    try {
      return { success: true, data: generateIcaiProfitAndLossReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:stockSummary', async (_event, filter) => {
    try {
      return { success: true, data: generateStockSummaryReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:gstSummary', async (_event, filter) => {
    try {
      return { success: true, data: generateGstSummaryReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('reports:capitalAccountsNote', async (_event, filter) => {
    try {
      return { success: true, data: generateCapitalAccountsNoteReport(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  // 6. Engine Posting & Cancellation (Rule 7: Writes must go through the engine)
  ipcMain.handle('engine:calculateProfitAllocation', async (_event, options) => {
    try {
      return { success: true, data: calculatePartnerAllocations(getCompanyDb(), options) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postProfitAllocation', async (_event, params) => {
    try {
      const res = postProfitAllocationVouchers(getCompanyDb(), params);
      return res;
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:postVoucher', async (_event, voucherInput) => {
    try {
      const db = getCompanyDb();
      const res = postVoucher(db, voucherInput);
      return res;
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('engine:cancelVoucher', async (_event, payload: { voucherId: string; reason: string; performedBy?: string }) => {
    try {
      const db = getCompanyDb();
      const res = cancelVoucher(db, payload.voucherId, payload.reason, payload.performedBy);
      return res;
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}
