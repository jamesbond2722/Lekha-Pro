import { 
  FullBackupData, 
  Company, 
  Voucher 
} from '../types';
import { DEFAULT_PLUGIN_SETTINGS } from '../config/defaults';
import { COMPANY_PREF_KEYS } from '../types/settingsAndBackupTypes';
import { getDbBridge, requireDbBridge } from './dbBridge';
import { mapRawVouchers } from './storageVoucherMapper';
import { mapCompanyFromSettings, mapMasterRows } from './storageMasterMapper';

/**
 * Data access for the application shell.
 *
 * Hard rules enforced here:
 *  - No fabricated data. If the database cannot be read, we throw and the shell
 *    shows a red error screen. We never fall back to in-memory sample rows.
 *  - No localStorage (money is never stored in the browser).
 */

// In-memory cache of the data last loaded from SQLite (used for synchronous
// state initialisation only; it is never seed/sample data).
let inMemoryData: FullBackupData | null = null;

export function getEmptyBackupData(): FullBackupData {
  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: [],
    groups: [],
    stockGroups: [],
    categories: [],
    godowns: [],
    ledgers: [],
    units: [],
    stockItems: [],
    vouchers: [],
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    auditLogs: []
  };
}

export function getLekhaDb(): any {
  return getDbBridge();
}

/**
 * Synchronous initial state for React before the first database read.
 * It is always empty: the Welcome screen is shown until a company is opened.
 */
export function loadDataSync(): FullBackupData {
  return inMemoryData || getEmptyBackupData();
}

export function resetApplicationData(): FullBackupData {
  const empty = getEmptyBackupData();
  inMemoryData = empty;
  return empty;
}

/**
 * Reads the whole open company through the narrow IPC queries.
 * Throws with the technical message if any read fails.
 */
export async function loadApplicationData(): Promise<FullBackupData> {
  const db = requireDbBridge();

  let targetPath: string | null = null;
  if (db.consumePendingOpenFile) {
    const pendingRes = await db.consumePendingOpenFile();
    if (pendingRes?.success && pendingRes.filePath) {
      targetPath = pendingRes.filePath;
    }
  }

  if (!targetPath) {
    const defaultPathRes = await db.getDefaultCompanyPath();
    if (!defaultPathRes?.success) {
      throw new Error(defaultPathRes?.error || 'Could not determine which company file to open.');
    }
    targetPath = defaultPathRes.filePath;
  }

  // No company on disk yet (or explicitly closed): the Welcome screen is the correct state.
  if (!targetPath) {
    return resetApplicationData();
  }

  const openRes = await db.openCompany(targetPath);
  if (!openRes?.success) {
    if (openRes?.requiresAuth) {
      return resetApplicationData();
    }
    throw new Error(
      `Could not open the company file "${targetPath}". ${openRes?.error || ''}`.trim()
    );
  }

  const settings = await db.query('company:getSettings');
  if (!settings) {
    throw new Error(
      `The company file "${targetPath}" has no settings row. It may be damaged or not a LekhaPro file.`
    );
  }
  const profile = await db.query('company:getProfile').catch(() => null);
  const secInfo = db.getCompanySecurity ? await db.getCompanySecurity().catch(() => null) : null;
  const appSettingsRes = db.getAppSettings ? await db.getAppSettings().catch(() => null) : null;
  const companyPrefsRes = db.getCompanyPrefs ? await db.getCompanyPrefs().catch(() => null) : null;
  let storedPluginSettings = { ...DEFAULT_PLUGIN_SETTINGS };
  try {
    const rawF12 = appSettingsRes?.success && appSettingsRes.data?.f12_config;
    if (rawF12) {
      const parsed = JSON.parse(rawF12) as Record<string, unknown>;
      for (const k of COMPANY_PREF_KEYS) delete parsed[k];
      storedPluginSettings = { ...storedPluginSettings, ...parsed };
    }
  } catch {
    storedPluginSettings = { ...DEFAULT_PLUGIN_SETTINGS };
  }
  if (companyPrefsRes?.success && companyPrefsRes.prefs) {
    storedPluginSettings = { ...storedPluginSettings, ...companyPrefsRes.prefs };
  }

  const groupsRaw = await db.query('group:getAll');
  const stockGroupsRaw = await db.query('stockGroup:getAll');
  const categoriesRaw = await db.query('category:getAll');
  const godownsRaw = await db.query('godown:getAll');
  const unitsRaw = await db.query('unit:getAll');
  const stockItemsRaw = await db.query('stock:getAll');
  const ledgersRaw = await db.query('ledger:getAll');
  const vouchersRaw = await db.query('voucher:getAll');
  const auditLogsRaw = await db.query('audit:getAll');

  const company = mapCompanyFromSettings(settings, profile, secInfo, targetPath);
  const { groups, ledgers, stockGroups, categories, godowns, units, stockItems } = mapMasterRows({
    companyId: company.id,
    groupsRaw,
    ledgersRaw,
    stockGroupsRaw,
    categoriesRaw,
    godownsRaw,
    unitsRaw,
    stockItemsRaw
  });

  const vouchers: Voucher[] = mapRawVouchers(vouchersRaw, company.id);

  let allCompanies: Company[] = [company];
  const listRes = await db.listCompanies();
  if (!listRes?.success) {
    throw new Error(listRes?.error || 'Could not list company files.');
  }
  const others = (listRes.companies || [])
    .filter((c: any) => c.filePath !== targetPath)
    .map((c: any) => ({
      ...company,
      id: c.id,
      name: c.name,
      gstin: c.gstin || '',
      state: c.state || '',
      financialYearStart: c.financialYearStart || '',
      financialYearEnd: c.financialYearEnd || '',
      filePath: c.filePath,
      fileName: c.fileName,
      readable: c.readable,
      hasPassword: Boolean(c.hasPassword),
      passwordHint: c.passwordHint || null
    }));
  allCompanies = [company, ...others];

  const result: FullBackupData = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    companies: allCompanies,
    ledgers,
    groups,
    stockGroups,
    categories,
    godowns,
    units,
    stockItems,
    vouchers,
    pluginSettings: storedPluginSettings,
    auditLogs: (auditLogsRaw || []).map((a: any) => ({
      id: a.id,
      companyId: company.id,
      timestamp: a.created_at,
      action: a.action,
      entityType: a.entity_type,
      entityName: a.entity_id,
      details: a.details_json
    }))
  };

  inMemoryData = result;
  return result;
}

import { exportBackupFile, importBackupFile as parseBackupFile } from './backupFileHelper';
export { exportBackupFile };

export async function importBackupFile(file: File): Promise<FullBackupData> {
  const parsed = await parseBackupFile(file);
  inMemoryData = parsed;
  return parsed;
}
