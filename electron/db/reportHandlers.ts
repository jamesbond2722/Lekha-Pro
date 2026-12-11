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
  generateCapitalAccountsNoteReport,
  generateFullLedgerStatement,
  generateRatioAndCashFlowReport,
  generateExceptionReports
} from '../engine/reports';
import { requirePermission } from '../engine/auth/session';
import type { Permission } from '../engine/auth/authEngine';

/**
 * Every report is protected by a named permission inside the main process,
 * so a Data Entry user cannot open a financial statement even if a screen
 * (or a shortcut) points at it.
 */
function handleReport(
  channel: string,
  permission: Permission,
  generate: (db: ReturnType<typeof getCompanyDb>, filter: any) => unknown
): void {
  ipcMain.handle(channel, async (_event, filter) => {
    try {
      requirePermission(permission);
      return { success: true, data: generate(getCompanyDb(), filter) };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}

export function registerReportIpcHandlers(): void {
  handleReport('reports:dayBook', 'report.dayBook', generateDayBookReport);
  handleReport('reports:trialBalance', 'report.trialBalance', generateTrialBalanceReport);
  handleReport('reports:pnl', 'report.pnl', generateProfitAndLossReport);
  handleReport('reports:balanceSheet', 'report.balanceSheet', generateBalanceSheetReport);
  handleReport('reports:icaiBalanceSheet', 'report.balanceSheet', generateIcaiBalanceSheetReport);
  handleReport('reports:icaiPnl', 'report.pnl', generateIcaiProfitAndLossReport);
  handleReport('reports:capitalAccountsNote', 'report.capitalNote', generateCapitalAccountsNoteReport);
  handleReport('reports:stockSummary', 'report.stockSummary', generateStockSummaryReport);
  handleReport('reports:gstSummary', 'report.gst', generateGstSummaryReport);
  handleReport('reports:ledgerStatement', 'report.dayBook', generateFullLedgerStatement);
  handleReport('reports:ratioAndCashFlow', 'report.balanceSheet', generateRatioAndCashFlowReport);
  handleReport('reports:exceptionReports', 'report.dayBook', generateExceptionReports);
}
