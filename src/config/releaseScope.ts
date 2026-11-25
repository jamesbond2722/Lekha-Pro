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
  { view: 'trialBalance', title: 'Trial Balance', release: 'v1.0', enabled: true, reason: 'Engine report' },
  { view: 'pnl', title: 'Profit & Loss', release: 'v1.0', enabled: true, reason: 'ICAI + T-format' },
  { view: 'balanceSheet', title: 'Balance Sheet', release: 'v1.0', enabled: true, reason: 'ICAI + T-format' },
  { view: 'stockSummary', title: 'Stock Summary', release: 'v1.0', enabled: true, reason: 'Engine report' },
  { view: 'masters', title: 'Masters', release: 'v1.0', enabled: true, reason: 'Groups, ledgers, stock masters' },
  { view: 'partners', title: 'Partners', release: 'v1.0', enabled: true, reason: 'Partnership capital and profit sharing' },
  { view: 'capitalNote', title: "Partners' Capital Note", release: 'v1.0', enabled: true, reason: 'ICAI note' },
  { view: 'xmlMigration', title: 'Tally Import / Export', release: 'v1.0', enabled: true, reason: 'Tally migration tools' },
  { view: 'features', title: 'Company Features', release: 'v1.0', enabled: true, reason: 'Shows only implemented features' },
  { view: 'editLog', title: 'Edit Log', release: 'v1.0', enabled: true, reason: 'Audit trail with hash chain' },
  { view: 'gstHub', title: 'GST Returns', release: 'v1.0', enabled: true, reason: 'GSTR-1 and GSTR-3B screens' },
  { view: 'backupRestore', title: 'Backup & Restore', release: 'v1.0', enabled: true, reason: 'Backup and restore' },
  { view: 'universalReport', title: 'Report viewer', release: 'v1.0', enabled: true, reason: 'Cash book, bank book, ageing' },
  { view: 'systemCheck', title: 'System Check', release: 'v1.0', enabled: true, reason: 'Diagnostics' },

  // ---- Later releases: hidden until rebuilt on real data ----
  { view: 'gstSummary', title: 'GST Summary (old)', release: 'v1.0', enabled: false, reason: 'Superseded by the GST Returns screen' },
  { view: 'plugins', title: 'Plugins', release: 'v1.1', enabled: false, reason: 'Not built yet' },
  { view: 'yearEndClosing', title: 'Year-End Closing', release: 'v1.1', enabled: false, reason: 'Not part of the v1.0 scope' },
  { view: 'banking', title: 'Banking & BRS', release: 'v1.1', enabled: false, reason: 'Bank reconciliation is a v1.1 feature' },
  { view: 'taxCenter', title: 'TDS & Tax Center', release: 'v1.1', enabled: false, reason: 'TDS / advance tax is a v1.1 feature' },
  { view: 'compliance', title: 'Due Dates Calendar', release: 'v1.1', enabled: false, reason: 'Statutory calendar is a v1.1 feature' },
  { view: 'inventoryHub', title: 'Warehouse & Batches', release: 'v1.3', enabled: false, reason: 'Advanced inventory is a later release' },
  { view: 'institution', title: 'School / Trust DCB', release: 'v1.2', enabled: false, reason: 'Educational trusts are a v1.2 feature' }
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
 * Entity types the Create Company wizard may offer.
 * Only types whose chart of accounts + ICAI format are proven end to end by a
 * test are listed here (see tests/companySeeder.test.ts).
 */
export const WIZARD_ENTITY_TYPES = ['PROPRIETORSHIP', 'PARTNERSHIP'] as const;

export function isEntityTypeEnabled(entityType: string): boolean {
  return (WIZARD_ENTITY_TYPES as readonly string[]).includes(entityType);
}

/**
 * Industry manifests offered in v1.0: sole proprietor, partnership and trader.
 * The other packs belong to later releases.
 */
export const WIZARD_INDUSTRY_KEYS = [
  'proprietor_generic',
  'partnership_generic',
  'trader_wholesale'
] as const;

export function isIndustryEnabled(key: string): boolean {
  return (WIZARD_INDUSTRY_KEYS as readonly string[]).includes(key);
}

/**
 * Feature flags that are actually implemented and tested. The F11 screen and
 * the wizard module list must show only these (KILO_MASTER_PROMPT 3.9).
 */
export const IMPLEMENTED_FEATURE_KEYS = ['gst', 'inventory', 'multi_godown', 'audit_trail'] as const;

export function isFeatureImplemented(key: string): boolean {
  return (IMPLEMENTED_FEATURE_KEYS as readonly string[]).includes(key);
}
