import type { ReportScaleFactor } from '../utils/formatters';

export interface TrialBalanceF12Config {
  viewMode: 'group' | 'ledger';
  isDetailed: boolean;
  showOpening: boolean;
  showTransactions: boolean;
  nettTransactionsOnly: boolean;
  showClosing: boolean;
  showZeroBalances: boolean;
  scale: ReportScaleFactor;
  sortBy: 'default' | 'alpha_asc' | 'closing_desc';
}

export interface BalanceSheetF12Config {
  format: 'icai' | 'tformat';
  isDetailed: boolean;
  showPercentages: boolean;
  showPreviousPeriod: boolean;
  showZeroLines: boolean;
  showWorkingCapital: boolean;
  scale: ReportScaleFactor;
}

export interface PnlF12Config {
  format: 'icai' | 'tformat';
  isDetailed: boolean;
  showPercentages: boolean;
  showPreviousPeriod?: boolean;
  showStockBreakup: boolean;
  showZeroLines: boolean;
  scale: ReportScaleFactor;
}

export interface LedgerStatementF12Config {
  viewMode: 'vouchers' | 'monthly';
  viewModeDefaultVersion?: number;
  isDetailed: boolean;
  showRunningBalance: boolean;
  showNarration: boolean;
  showVoucherNo: boolean;
  showBillRefs: boolean;
  sortOrder: 'date_asc' | 'date_desc' | 'amount_desc' | 'vch_asc';
}

export interface DayBookF12Config {
  isDetailed: boolean;
  sortDefaultVersion?: number;
  showNarration: boolean;
  showCancelled: boolean;
  sortOrder: 'date_asc' | 'date_desc' | 'amount_desc';
}

export interface StockSummaryF12Config {
  viewMode: 'group' | 'item';
  isDetailed: boolean;
  showZeroItems: boolean;
  showHsn: boolean;
  showOpening: boolean;
  showInwards: boolean;
  showOutwards: boolean;
  showClosing: boolean;
  showAvgRate: boolean;
  showValuationMethod: boolean;
}

export interface BillsOutstandingF12Config {
  showOverdueOnly: boolean;
  showCleared: boolean;
  sortBy: 'due_asc' | 'amount_desc' | 'party_asc';
}

export interface AllReportF12Config {
  trialBalance: TrialBalanceF12Config;
  balanceSheet: BalanceSheetF12Config;
  pnl: PnlF12Config;
  ledgerStatement: LedgerStatementF12Config;
  daybook: DayBookF12Config;
  stockSummary: StockSummaryF12Config;
  billsOutstanding: BillsOutstandingF12Config;
}

/**
 * Option A Chronological Standard:
 * Both Ledger Vouchers (including Trial Balance / Month drill-downs) and
 * Day Book default to `date_asc` (1st -> 31st) so Opening-to-Closing flow,
 * running balances, and Excel exports read chronologically. Users can switch
 * anytime with the one-click Oldest / Newest toolbar toggle.
 */
export const DEFAULT_REPORT_F12_CONFIG: AllReportF12Config = {
  trialBalance: {
    viewMode: 'group',
    isDetailed: false,
    showOpening: false,
    showTransactions: true,
    nettTransactionsOnly: false,
    showClosing: true,
    showZeroBalances: false,
    scale: 'actual',
    sortBy: 'default'
  },
  balanceSheet: {
    format: 'icai',
    isDetailed: false,
    showPercentages: false,
    showPreviousPeriod: true,
    showZeroLines: false,
    showWorkingCapital: true,
    scale: 'actual'
  },
  pnl: {
    format: 'icai',
    isDetailed: false,
    showPercentages: false,
    showPreviousPeriod: true,
    showStockBreakup: true,
    showZeroLines: false,
    scale: 'actual'
  },
  ledgerStatement: {
    viewMode: 'monthly',
    viewModeDefaultVersion: 2,
    isDetailed: false,
    showRunningBalance: true,
    showNarration: true,
    showVoucherNo: true,
    showBillRefs: true,
    sortOrder: 'date_asc'
  },
  daybook: {
    isDetailed: false,
    showNarration: true,
    showCancelled: true,
    sortOrder: 'date_asc',
    sortDefaultVersion: 2
  },
  stockSummary: {
    viewMode: 'group',
    isDetailed: false,
    showZeroItems: true,
    showHsn: true,
    showOpening: true,
    showInwards: true,
    showOutwards: true,
    showClosing: true,
    showAvgRate: true,
    showValuationMethod: false
  },
  billsOutstanding: {
    showOverdueOnly: false,
    showCleared: false,
    sortBy: 'due_asc'
  }
};

export function mergeReportF12Config(raw?: Partial<AllReportF12Config> | null): AllReportF12Config {
  if (!raw) return DEFAULT_REPORT_F12_CONFIG;
  return {
    trialBalance: { ...DEFAULT_REPORT_F12_CONFIG.trialBalance, ...(raw.trialBalance || {}) },
    balanceSheet: { ...DEFAULT_REPORT_F12_CONFIG.balanceSheet, ...(raw.balanceSheet || {}) },
    pnl: { ...DEFAULT_REPORT_F12_CONFIG.pnl, ...(raw.pnl || {}) },
    ledgerStatement: {
      ...DEFAULT_REPORT_F12_CONFIG.ledgerStatement,
      ...(raw.ledgerStatement || {}),
      // Phase P4: Upgrade legacy v1 default ('vouchers') once to Monthly-First ('monthly')
      viewMode:
        (raw.ledgerStatement?.viewModeDefaultVersion ?? 1) < 2
          ? 'monthly'
          : (raw.ledgerStatement?.viewMode || 'monthly'),
      viewModeDefaultVersion: 2
    },
    daybook: {
      ...DEFAULT_REPORT_F12_CONFIG.daybook,
      ...(raw.daybook || {}),
      // Migrate legacy v1 saved 'date_desc' once to Option A 'date_asc' (1st -> 31st)
      sortOrder: (raw.daybook?.sortDefaultVersion ?? 1) < 2 ? 'date_asc' : (raw.daybook?.sortOrder || 'date_asc'),
      sortDefaultVersion: 2,
    },
    stockSummary: { ...DEFAULT_REPORT_F12_CONFIG.stockSummary, ...(raw.stockSummary || {}) },
    billsOutstanding: { ...DEFAULT_REPORT_F12_CONFIG.billsOutstanding, ...(raw.billsOutstanding || {}) }
  };
}
