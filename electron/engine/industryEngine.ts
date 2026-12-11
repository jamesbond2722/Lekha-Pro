import type { SqliteDatabase } from '../db/types';
import { getAssetPath } from '../db/assetPaths';
import * as fs from 'fs';
import * as path from 'path';
import {
  loadFeatureDefinitions,
  resolveFeatureDependencies,
  setCompanyProfile,
  CompanyProfile
} from './featureFlags';

export interface IndustryManifest {
  key: string;
  label: string;
  entity: string[];
  coaPack: string;
  features: string[];
  voucherTypes: string[];
  reports: string[];
  widgets: string[];
  dueDateSet: string;
  defaults: {
    accounting_basis: 'accrual' | 'cash' | 'mixed';
    inventory: 'on' | 'off';
  };
}

export function loadIndustryManifests(templatesDir?: string): Record<string, IndustryManifest> {
  const baseDir = templatesDir || getAssetPath('templates');
  const industriesDir = path.join(baseDir, 'industries');
  if (!fs.existsSync(industriesDir)) {
    throw new Error(`Industries directory not found at: ${industriesDir}`);
  }

  const files = fs.readdirSync(industriesDir).filter((f) => f.endsWith('.json'));
  const manifests: Record<string, IndustryManifest> = {};

  for (const file of files) {
    const filePath = path.join(industriesDir, file);
    try {
      const data: IndustryManifest = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      manifests[data.key] = data;
    } catch (err: any) {
      console.error(`Error reading industry manifest ${file}:`, err.message);
    }
  }

  return manifests;
}

export function getIndustryManifest(key: string, templatesDir?: string): IndustryManifest | null {
  const manifests = loadIndustryManifests(templatesDir);
  return manifests[key] || null;
}

export function validateIndustryManifest(manifest: IndustryManifest): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!manifest.key) errors.push('Missing manifest key');
  if (!manifest.label) errors.push('Missing manifest label');
  if (!Array.isArray(manifest.entity) || manifest.entity.length === 0) {
    errors.push('Manifest must support at least one entity type');
  }
  if (!manifest.coaPack) errors.push('Missing coaPack reference');
  if (!Array.isArray(manifest.features)) errors.push('Features must be an array');
  if (!Array.isArray(manifest.voucherTypes)) errors.push('Voucher types must be an array');
  if (!Array.isArray(manifest.reports)) errors.push('Reports must be an array');
  if (!Array.isArray(manifest.widgets)) errors.push('Widgets must be an array');
  if (!manifest.defaults?.accounting_basis) errors.push('Missing defaults.accounting_basis');

  return {
    valid: errors.length === 0,
    errors
  };
}

export function applyIndustryToCompany(
  db: SqliteDatabase,
  manifestKey: string,
  options: {
    entityType: string;
    templatesDir?: string;
    accountingBasis?: 'accrual' | 'cash' | 'mixed';
    gstRegistered?: boolean;
    gstScheme?: string;
    tdsApplicable?: boolean;
    auditApplicable?: boolean;
    pan?: string;
    tan?: string;
    stateCode?: string;
    customFeatures?: string[];
  }
): { success: boolean; enabledFeatures: string[] } {
  const manifest = getIndustryManifest(manifestKey, options.templatesDir);
  if (!manifest) {
    throw new Error(`Industry manifest not found: ${manifestKey}`);
  }

  const now = new Date().toISOString();

  // 1. Resolve and apply feature flags with source='industry'
  let featureDefs: any[] = [];
  try {
    featureDefs = loadFeatureDefinitions(options.templatesDir);
  } catch {
    featureDefs = [];
  }

  const baseFeatures = options.customFeatures && options.customFeatures.length > 0
    ? options.customFeatures
    : manifest.features;
  const allToEnable = resolveFeatureDependencies(baseFeatures, featureDefs);

  const applyTx = db.transaction(() => {
    // 1. Company Profile
    const profile: Partial<CompanyProfile> = {
      entityType: options.entityType,
      industryKey: manifestKey,
      accountingBasis: options.accountingBasis || manifest.defaults.accounting_basis || 'accrual',
      fyStartMonth: 4,
      gstRegistered: options.gstRegistered ?? false,
      gstScheme: options.gstScheme || null,
      tdsApplicable: options.tdsApplicable ?? false,
      auditApplicable: options.auditApplicable ?? false,
      stateCode: options.stateCode || null,
      pan: options.pan || null,
      tan: options.tan || null
    };
    setCompanyProfile(db, profile);

    // 2. Feature Flags
    const insertFlag = db.prepare(`
      INSERT INTO feature_flags (key, enabled, source, updated_at)
      VALUES (?, 1, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        enabled = 1,
        source = 'industry',
        updated_at = excluded.updated_at
    `);

    for (const featKey of allToEnable) {
      const isDirect = manifest.features.includes(featKey);
      insertFlag.run(featKey, isDirect ? 'industry' : 'dependency', now);
    }

    // 3. Ensure Manifest Voucher Types exist
    const insertVType = db.prepare(`
      INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method, next_number, is_default)
      VALUES (?, ?, ?, 'Auto', 1, 0)
    `);

    for (const vtName of manifest.voucherTypes) {
      const id = `vt_${vtName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      let category = 'Journal';
      if (/receipt/i.test(vtName)) category = 'Receipt';
      else if (/payment/i.test(vtName)) category = 'Payment';
      else if (/sales|invoice|bill/i.test(vtName)) category = 'Sales';
      else if (/purchase/i.test(vtName)) category = 'Purchase';
      else if (/contra/i.test(vtName)) category = 'Contra';

      insertVType.run(id, vtName, category);
    }
  });

  applyTx();

  return {
    success: true,
    enabledFeatures: allToEnable
  };
}
