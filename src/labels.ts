import { AppView } from './types';

/**
 * Every word the owner reads comes from this file.
 * Rules (Section 2.1 Rule 13 & 17):
 *  - Plain English an accountant uses at a desk, no software jargon;
 *  - Never use the Tally name or logo in user-visible labels;
 *  - No "Hub", "Workspace", "Dashboard" or "Console".
 */
export const SCREEN_TITLES: Record<AppView, string> = {
  dashboard: 'Home',
  daybook: 'Day Book',
  ledgerStatement: 'Ledger Vouchers',
  ledgerMonthlySummary: 'Ledger Monthly Summary',
  partyItemAnalysis: 'Party-Item Analysis',
  movementAnalysis: 'Movement Analysis',
  trialBalance: 'Trial Balance',
  pnl: 'Profit & Loss',
  balanceSheet: 'Balance Sheet',
  ratioAndCashFlow: 'Ratio Analysis & Cash Flow',
  exceptionReports: 'Exception Reports',
  stockSummary: 'Stock Summary',
  billsOutstanding: 'Bills Outstanding',
  gstSummary: 'GST Summary',
  masters: 'Masters',
  partners: 'Partners',
  capitalNote: "Partners' Capital Note",
  xmlMigration: 'Legacy XML Import / Export',
  plugins: 'Add-ons',
  configure: 'Configure',
  features: 'Company Features',
  vouchers: 'Vouchers',
  editLog: 'Audit Trail',
  yearEndClosing: 'Year-End Closing',
  universalReport: 'Report',
  systemCheck: 'System Check',
  banking: 'Banking & BRS',
  gstHub: 'GST Returns',
  einvoiceCenter: 'e-Invoice Center',
  ewayCenter: 'E-Way Bill Center',
  taxCenter: 'TDS & Tax',
  backupRestore: 'Backup & Restore',
  compliance: 'Due Dates Calendar',
  inventoryHub: 'Warehouse & Batches',
  stockHub: 'Stock Hub',
  salesHub: 'Sales Hub',
  purchaseHub: 'Purchase Hub',
  accountsHub: 'Accounts Hub',
  taxHub: 'Tax and Compliance Hub',
  dataHub: 'Data and Settings Hub',
  institution: 'School / Trust',
  scanBill: 'Scan Purchase Bill',
  voiceAssistant: 'Voice & Quick Entry',
  fixedAssetsSchedule: 'Fixed Assets & Depreciation',
  statutoryUpdates: 'Statutory Updates',
  blockedItcRegister: 'Blocked & Expensed ITC',
  yearEndPack: 'Year-End CA Pack',
  proposedEntries: 'Proposed Entries',
  reconciliationWorkbench: 'Reconciliation Workbench',
};

export const MENU_SECTIONS = {
  masters: 'Masters',
  transactions: 'Transactions',
  reports: 'Reports',
  utilities: 'Utilities',
} as const;
