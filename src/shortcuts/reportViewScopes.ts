export const REPORT_VIEW_TITLES: Record<string, string> = {
  daybook: 'Day Book',
  trialBalance: 'Trial Balance',
  pnl: 'Profit & Loss',
  balanceSheet: 'Balance Sheet',
  stockSummary: 'Stock Summary',
  ledgerStatement: 'Ledger Statement',
  ledgerMonthlySummary: 'Ledger Monthly Summary',
  partyItemAnalysis: 'Party-Item Analysis',
  movementAnalysis: 'Movement Analysis',
  billsOutstanding: 'Bills Outstanding',
  gstSummary: 'GST Summary',
  gstHub: 'GST Returns & Audit',
  ratioAndCashFlow: 'Ratio Analysis & Cash Flow',
  capitalNote: "Partners' Capital Note",
  exceptionReports: 'Exception Reports',
  universalReport: 'Financial Report'
};

export const NON_HOME_SCREEN_TITLES: Record<string, string> = {
  inventoryHub: 'Inventory Management Hub',
  taxCenter: 'Tax & TDS Center',
  bankingHub: 'Banking & Reconciliation',
  yearEndClosing: 'Year-End Closing',
  features: 'Company Features (F11)',
  configure: 'Configure (F12)',
  xmlMigration: 'Import & Data Migration',
  auditLog: 'Audit Log',
  editLog: 'Edit Log & Audit Trail',
  systemCheck: 'System Health Check'
};

export function isReportView(view?: string | null): boolean {
  return Boolean(view && Object.prototype.hasOwnProperty.call(REPORT_VIEW_TITLES, view));
}
