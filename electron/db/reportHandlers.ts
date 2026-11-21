import { ipcMain } from 'electron';
import { getCompanyDb } from './dbManager';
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

export function registerReportIpcHandlers(): void {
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
}
