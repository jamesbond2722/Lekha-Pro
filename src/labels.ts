import { AppView } from './types';

/**
 * Every word the owner reads comes from this file (KILO_MASTER_PROMPT 3.1).
 *
 * Rules for the words below:
 *  - plain English an accountant would use at a desk, not software jargon;
 *  - no "Hub", "Workspace", "Dashboard" or "Console";
 *  - no brackets in names.
 *
 * When a screen needs a new title, change it here, not inside the screen.
 */
export const SCREEN_TITLES: Record<AppView, string> = {
  dashboard: 'Home',
  daybook: 'Day Book',
  trialBalance: 'Trial Balance',
  pnl: 'Profit & Loss',
  balanceSheet: 'Balance Sheet',
  stockSummary: 'Stock Summary',
  gstSummary: 'GST Summary',
  masters: 'Masters',
  partners: 'Partners',
  capitalNote: "Partners' Capital Note",
  xmlMigration: 'Tally Import / Export',
  plugins: 'Add-ons',
  features: 'Company Features',
  vouchers: 'Vouchers',
  editLog: 'Audit Trail',
  yearEndClosing: 'Year-End Closing',
  universalReport: 'Report',
  systemCheck: 'System Check',
  banking: 'Banking & BRS',
  gstHub: 'GST Returns',
  taxCenter: 'TDS & Tax',
  backupRestore: 'Backup & Restore',
  compliance: 'Due Dates Calendar',
  inventoryHub: 'Warehouse & Batches',
  institution: 'School / Trust'
};

/** Section headings used by the main menu. */
export const MENU_SECTIONS = {
  masters: 'Masters',
  transactions: 'Transactions',
  reports: 'Reports',
  utilities: 'Utilities'
} as const;
