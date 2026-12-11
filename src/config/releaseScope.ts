import { AppView } from '../types';

/**
 * Release scope for the current version (KILO_MASTER_PROMPT section 1).
 *
 * HARD RULE: a screen or feature outside the current release is HIDDEN — not
 * shown with sample data. The code stays in the repository so it can return in
 * its own release, but every menu, shortcut, Go-To entry and wizard list reads
 * this file, and `GatewayLayout` refuses to render a disabled view.
 *
 * Only flip `enabled` to true when the screen has been rebuilt on real data and
 * has an automated test.
 */

export type ReleaseVersion = 'v1.0' | 'v1.1' | 'v1.2' | 'v1.3';

export interface ViewScope {
  view: AppView;
  title: string;
  release: ReleaseVersion;
  enabled: boolean;
  reason: string;
}

export const VIEW_SCOPE: ViewScope[] = [
  // ---- v1.0: released ----
  { view: 'dashboard', title: 'Home', release: 'v1.0', enabled: true, reason: 'Home screen' },
  { view: 'vouchers', title: 'Voucher entry', release: 'v1.0', enabled: true, reason: 'All core voucher types' },
  { view: 'daybook', title: 'Day Book', release: 'v1.0', enabled: true, reason: 'Engine report' },
  { view: 'ledgerStatement', title: 'Ledger Vouchers', release: 'v1.0', enabled: true, reason: 'Full ledger vouchers and monthly summary' },
  { view: 'ledgerMonthlySummary', title: 'Ledger Monthly Summary', release: 'v1.0', enabled: true, reason: 'Period bucket summary with Change View and clickable SVG chart' },
  { view: 'partyItemAnalysis', title: 'Party-Item Analysis', release: 'v1.0', enabled: true, reason: 'Party & group item movement with effective rates and margin' },
  { view: 'movementAnalysis', title: 'Movement Analysis', release: 'v1.0', enabled: true, reason: 'Stock movement by group/category/item/ledger & godown transfers' },
  { view: 'trialBalance', title: 'Trial Balance', release: 'v1.0', enabled: true, reason: 'Engine report' },
  { view: 'pnl', title: 'Profit & Loss', release: 'v1.0', enabled: true, reason: 'ICAI + T-format' },
  { view: 'balanceSheet', title: 'Balance Sheet', release: 'v1.0', enabled: true, reason: 'ICAI + T-format' },
  { view: 'ratioAndCashFlow', title: 'Ratio Analysis & Cash Flow', release: 'v1.0', enabled: true, reason: 'Financial ratios & monthly cash flow from SQLite' },
  { view: 'stockSummary', title: 'Stock Summary', release: 'v1.0', enabled: true, reason: 'Engine report' },
  { view: 'billsOutstanding', title: 'Bills Outstanding', release: 'v1.0', enabled: true, reason: 'Native bill-by-bill receivables and payables tracker' },
  { view: 'masters', title: 'Masters', release: 'v1.0', enabled: true, reason: 'Groups, ledgers, stock masters' },
  { view: 'partners', title: 'Partners', release: 'v1.0', enabled: true, reason: 'Partnership capital and profit sharing' },
  { view: 'capitalNote', title: "Partners' Capital Note", release: 'v1.0', enabled: true, reason: 'ICAI note' },
  { view: 'xmlMigration', title: 'Legacy XML Import / Export', release: 'v1.0', enabled: true, reason: 'Legacy XML migration tools' },
  { view: 'features', title: 'Company Features', release: 'v1.0', enabled: true, reason: 'Shows only implemented features' },
  { view: 'configure', title: 'Configure', release: 'v1.0', enabled: true, reason: 'Voucher entry, display and print settings (F12)' },
  { view: 'editLog', title: 'Edit Log', release: 'v1.0', enabled: true, reason: 'Audit trail with hash chain' },
  { view: 'gstHub', title: 'GST Returns', release: 'v1.0', enabled: true, reason: 'GSTR-1 and GSTR-3B screens' },
  { view: 'einvoiceCenter', title: 'e-Invoice Center', release: 'v1.0', enabled: true, reason: 'Bulk e-Invoice preparation, validation, export & history' },
  { view: 'ewayCenter', title: 'E-Way Bill Center', release: 'v1.0', enabled: true, reason: 'Bulk E-Way Bill preparation, validation, export & tracking' },
  { view: 'backupRestore', title: 'Backup & Restore', release: 'v1.0', enabled: true, reason: 'Backup and restore' },
  { view: 'universalReport', title: 'Report viewer', release: 'v1.0', enabled: true, reason: 'Cash book, bank book, ageing' },
  { view: 'systemCheck', title: 'System Check', release: 'v1.0', enabled: true, reason: 'Diagnostics' },

  { view: 'yearEndClosing', title: 'Year-End Closing', release: 'v1.0', enabled: true, reason: 'Financial years, rollover and split books' },
  // ---- Later releases: hidden until rebuilt on real data ----
  { view: 'gstSummary', title: 'GST Summary (old)', release: 'v1.0', enabled: false, reason: 'Superseded by the GST Returns screen' },
  { view: 'plugins', title: 'Plugins', release: 'v1.0', enabled: true, reason: 'Offline AI Plugin Studio & Modular Features' },
  { view: 'banking', title: 'Banking & BRS', release: 'v1.0', enabled: true, reason: 'BRS, Cheque Register & PDCs backed by SQLite' },
  { view: 'taxCenter', title: 'TDS & Tax Center', release: 'v1.0', enabled: true, reason: 'TDS Challan 281, Form 26Q & Advance Tax backed by SQLite' },
  { view: 'compliance', title: 'Due Dates Calendar', release: 'v1.0', enabled: true, reason: 'Statutory FY calendar & filing tracker in SQLite' },
  { view: 'inventoryHub', title: 'Warehouse & Batches', release: 'v1.0', enabled: true, reason: 'Godown transfers, batches & expiry' },
  { view: 'stockHub', title: 'Stock Hub', release: 'v1.0', enabled: true, reason: 'One tab for stock summary, godowns, batches, BOM, stock vouchers and price lists' },
  { view: 'salesHub', title: 'Sales Hub', release: 'v1.0', enabled: true, reason: 'One tab for sales invoices, quotations, orders, credit notes, receipts, customer outstanding and the Sales Register' },
  { view: 'purchaseHub', title: 'Purchase Hub', release: 'v1.0', enabled: true, reason: 'One tab for purchase bills, bill scanning, orders, debit notes, payments, supplier outstanding and the Purchase Register' },
  { view: 'accountsHub', title: 'Accounts Hub', release: 'v1.0', enabled: true, reason: 'One tab for Day Book, ledgers, Trial Balance, Profit and Loss, Balance Sheet, fixed assets, reconciliation, drafts and the Year-End CA Pack' },
  { view: 'taxHub', title: 'Tax and Compliance Hub', release: 'v1.0', enabled: true, reason: 'One tab for GST returns, blocked ITC, statutory updates, TDS and tax, banking and partners' },
  { view: 'dataHub', title: 'Data and Settings Hub', release: 'v1.0', enabled: true, reason: 'One tab for backup, import, AI Plugin Studio, voice entry and settings' },
  { view: 'institution', title: 'School / Trust DCB', release: 'v1.0', enabled: true, reason: 'School DCB Fee Register, Fund Accounting & Sec 133 (80G) Donations backed by SQLite' },
  { view: 'scanBill', title: 'Scan Purchase Bill', release: 'v1.0', enabled: true, reason: 'Offline purchase bill analyzer & review screen' },
  { view: 'voiceAssistant', title: 'Voice & Quick Entry', release: 'v1.0', enabled: true, reason: 'Offline voice/text query and Receipt/Payment draft assistant' },
  { view: 'fixedAssetsSchedule', title: 'Fixed Assets & Depreciation', release: 'v1.0', enabled: true, reason: 'Separate read-only Fixed Asset & Depreciation Schedule linked to Balance Sheet' },
  { view: 'statutoryUpdates', title: 'Statutory Updates', release: 'v1.0', enabled: true, reason: 'One-file signed .lekhapack statutory master refresh & rollback' },
  { view: 'blockedItcRegister', title: 'Blocked & Expensed ITC', release: 'v1.0', enabled: true, reason: 'Section 17(5) blocked credit & pending-CA review register' },
  { view: 'yearEndPack', title: 'Year-End CA Pack', release: 'v1.0', enabled: true, reason: 'Pre-checks, tie-out sanity, and one-click CA Audit Workbook export' },
  { view: 'proposedEntries', title: 'Proposed Entries', release: 'v1.0', enabled: true, reason: 'Human-approved draft inbox for depreciation, workbench & plugins' },
  { view: 'reconciliationWorkbench', title: 'Reconciliation Workbench', release: 'v1.0', enabled: true, reason: 'Built-in anomaly checks & safe draft proposals' }
];

const VIEW_MAP = new Map<AppView, ViewScope>(VIEW_SCOPE.map((v) => [v.view, v]));

export function getViewScope(view: AppView): ViewScope | undefined {
  return VIEW_MAP.get(view);
}

/** True when the screen is safe to show in this release. */
export function isViewEnabled(view: AppView): boolean {
  return VIEW_MAP.get(view)?.enabled === true;
}

export function enabledViews(): AppView[] {
  return VIEW_SCOPE.filter((v) => v.enabled).map((v) => v.view);
}

/**
 * Organisation types and industry packs are NOT limited here. The Create
 * Company wizard reads them from `electron/templates/entity_registry.json` and
 * the industry manifests, and each type carries the readiness status that
 * `npm run readiness` wrote after really creating a company of that type.
 */

/**
 * Feature flags that are actually implemented and tested. The F11 screen and
 * the wizard module list must show only these (KILO_MASTER_PROMPT 3.9).
 */
export const IMPLEMENTED_FEATURE_KEYS = ['gst', 'inventory', 'orders_and_challans', 'multi_godown', 'audit_trail', 'cost_centres', 'bill_wise', 'student_fees', 'fixed_assets'] as const;

export function isFeatureImplemented(key: string): boolean {
  return (IMPLEMENTED_FEATURE_KEYS as readonly string[]).includes(key);
}
