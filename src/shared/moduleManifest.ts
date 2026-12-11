/**
 * src/shared/moduleManifest.ts
 * ---------------------------------------------------------------------------
 * Phase 4B Modular Add-On Architecture (Part D Core / Section 8 & G4A.1):
 *   - Declarative, versioned `ModuleManifest` contract used by both built-in
 *     domain modules (starting with `fixed_assets`) and optional add-on packs.
 *   - Modules declare UI slots, reports, alerts, shortcuts, and permissions;
 *     the LekhaPro core renders them using shared UI primitives so every
 *     module automatically gets keyboard flow, themes, i18n, and audit safety.
 * ---------------------------------------------------------------------------
 */

export type ModuleCategory =
  | 'accounting'
  | 'statutory_tax'
  | 'inventory'
  | 'banking'
  | 'industry'
  | 'utilities';

export interface ModuleMenuDeclaration {
  id: string;
  section: 'Masters' | 'Transactions' | 'Reports' | 'Tax & Compliance' | 'Utilities';
  labelKey: string;
  defaultLabel: string;
  routeView: string;
  routeParams?: Record<string, string>;
  shortcutId?: string;
}

export interface ModuleReportDeclaration {
  reportId: string;
  titleKey: string;
  defaultTitle: string;
  defPath?: string;
}

export interface ModuleDashboardCardDeclaration {
  cardId: string;
  titleKey: string;
  defaultTitle: string;
  queryName: string;
  targetView: string;
}

export interface ModuleSettingsPanelDeclaration {
  panelId: string;
  titleKey: string;
  defaultTitle: string;
  section: 'vouchers' | 'features' | 'tax' | 'backup';
}

export interface ModulePermissions {
  readBooks: boolean;
  postVoucherViaEngine: boolean;
  readStatutoryMaster: boolean;
}

export interface ModuleManifest {
  manifestVersion: '1.0';
  id: string;
  name: string;
  version: string;
  category: ModuleCategory;
  description: string;
  minAppVersion: string;
  requiredFeatures: string[];
  allowedEntityTypes?: string[];
  excludedEntityTypes?: string[];
  menuItems: ModuleMenuDeclaration[];
  reports: ModuleReportDeclaration[];
  dashboardCards: ModuleDashboardCardDeclaration[];
  settingsPanels: ModuleSettingsPanelDeclaration[];
  shortcutIds: string[];
  permissions: ModulePermissions;
  translations?: Partial<Record<'en' | 'hi' | 'kn', Record<string, string>>>;
}

export function validateModuleManifest(raw: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Manifest must be a JSON object.'] };
  }
  const m = raw as Partial<ModuleManifest>;
  if (m.manifestVersion !== '1.0') errors.push('manifestVersion must be "1.0".');
  if (!m.id || !/^[a-z0-9_]+$/.test(m.id)) errors.push('id must be lowercase snake_case.');
  if (!m.name || typeof m.name !== 'string') errors.push('name is required.');
  if (!m.version || typeof m.version !== 'string') errors.push('version is required.');
  if (!m.permissions || typeof m.permissions.readBooks !== 'boolean') {
    errors.push('permissions.readBooks boolean is required.');
  }
  return { ok: errors.length === 0, errors };
}

export function isModuleApplicableToCompany(
  manifest: ModuleManifest,
  company: {
    entityType?: string;
    enabledFeatures?: ReadonlyArray<string>;
  },
): boolean {
  const features = new Set(company.enabledFeatures || []);
  for (const req of manifest.requiredFeatures || []) {
    if (!features.has(req)) return false;
  }
  const entity = company.entityType || '';
  if (manifest.allowedEntityTypes && manifest.allowedEntityTypes.length > 0) {
    if (!entity || !manifest.allowedEntityTypes.includes(entity)) return false;
  }
  if (manifest.excludedEntityTypes && entity && manifest.excludedEntityTypes.includes(entity)) {
    return false;
  }
  return true;
}
