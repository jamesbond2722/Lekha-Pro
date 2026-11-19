import { ipcMain, app } from 'electron';
import * as path from 'path';
import { 
  openCompanyDatabase, 
  closeCompanyDatabase, 
  getCompanyDb, 
  runInCompanyTransaction 
} from './dbManager';
import { executeNamedQuery } from './queries';
import {
  generateDayBookReport,
  generateTrialBalanceReport,
  generateProfitAndLossReport,
  generateBalanceSheetReport,
  generateStockSummaryReport,
  generateGstSummaryReport
} from '../engine/reports';
import { postVoucher, cancelVoucher } from '../engine/postVoucher';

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

  // 6. Engine Posting & Cancellation (Rule 7: Writes must go through the engine)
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
