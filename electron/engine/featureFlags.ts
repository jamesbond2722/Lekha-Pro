import type { SqliteDatabase } from '../db/types';
import { getAssetPath } from '../db/assetPaths';
import * as fs from 'fs';
import * as path from 'path';

export interface FeatureDefinition {
  key: string;
  label: string;
  group: string;
  dependsOn: string[];
  menuEntries: string[];
  voucherTypes: string[];
  reports: string[];
  widgets: string[];
}

export interface FeatureFlagRecord {
  key: string;
  enabled: boolean;
  source: 'industry' | 'user' | 'dependency';
  updatedAt: string;
}

export interface CompanyProfile {
  id?: number;
  entityType: string;
  industryKey: string;
  accountingBasis: 'accrual' | 'cash' | 'mixed';
  fyStartMonth: number;
  gstRegistered: boolean;
  gstScheme?: string | null;
  tdsApplicable: boolean;
  auditApplicable: boolean;
  stateCode?: string | null;
  pan?: string | null;
  tan?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export function loadFeatureDefinitions(templatesDir?: string): FeatureDefinition[] {
  const baseDir = templatesDir || getAssetPath('templates');
  const filePath = path.join(baseDir, 'features.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`Features definition file not found at: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function resolveFeatureDependencies(
  featuresToEnable: string[],
  featureDefs: FeatureDefinition[]
): string[] {
  const defMap = new Map<string, FeatureDefinition>();
  for (const def of featureDefs) {
    defMap.set(def.key, def);
  }

  const result = new Set<string>();

  function addWithDeps(key: string) {
    if (result.has(key)) return;
    const def = defMap.get(key);
    if (def && def.dependsOn) {
      for (const dep of def.dependsOn) {
        addWithDeps(dep);
      }
    }
    result.add(key);
  }

  for (const key of featuresToEnable) {
    addWithDeps(key);
  }

  return Array.from(result);
}

export function getFeatureFlags(db: SqliteDatabase): Record<string, FeatureFlagRecord> {
  const rows = db.prepare('SELECT key, enabled, source, updated_at FROM feature_flags').all() as any[];
  const flags: Record<string, FeatureFlagRecord> = {};
  for (const r of rows) {
    flags[r.key] = {
      key: r.key,
      enabled: r.enabled === 1,
      source: r.source,
      updatedAt: r.updated_at
    };
  }
  return flags;
}

export function isFeatureEnabled(db: SqliteDatabase, featureKey: string): boolean {
  const row = db.prepare('SELECT enabled FROM feature_flags WHERE key = ?').get(featureKey) as any;
  return row ? row.enabled === 1 : false;
}

export function requireFeature(db: SqliteDatabase, featureKey: string): void {
  if (!isFeatureEnabled(db, featureKey)) {
    throw new Error(`Feature "${featureKey}" is disabled for this company. Enable it under Features (F11) to proceed.`);
  }
}

export function resetFeaturesToIndustryDefault(
  db: SqliteDatabase,
  templatesDir?: string
): { success: boolean; enabledFeatures: string[] } {
  const profile = getCompanyProfile(db);
  if (!profile || !profile.industryKey) {
    throw new Error('No company profile or industry key found to reset features.');
  }
  const baseDir = templatesDir || getAssetPath('templates');
  const manifestPath = path.join(baseDir, 'industries', `${profile.industryKey}.json`);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Industry manifest not found for reset: ${profile.industryKey}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const defs = loadFeatureDefinitions(templatesDir);
  const toEnable = resolveFeatureDependencies(manifest.features, defs);
  const now = new Date().toISOString();

  const tx = db.transaction(() => {
    db.prepare('UPDATE feature_flags SET enabled = 0, updated_at = ?').run(now);
    const insertFlag = db.prepare(`
      INSERT INTO feature_flags (key, enabled, source, updated_at)
      VALUES (?, 1, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        enabled = 1,
        source = excluded.source,
        updated_at = excluded.updated_at
    `);
    for (const key of toEnable) {
      const isDirect = manifest.features.includes(key);
      insertFlag.run(key, isDirect ? 'industry' : 'dependency', now);
    }
  });
  tx();
  return { success: true, enabledFeatures: toEnable };
}

export function setFeatureFlag(
  db: SqliteDatabase,
  featureKey: string,
  enabled: boolean,
  source: 'industry' | 'user' | 'dependency' = 'user',
  templatesDir?: string
): void {
  const now = new Date().toISOString();

  if (enabled) {
    // Check and resolve dependencies
    let featureDefs: FeatureDefinition[] = [];
    try {
      featureDefs = loadFeatureDefinitions(templatesDir);
    } catch {
      // If features.json cannot be read, continue with target flag
    }
    const defMap = new Map<string, FeatureDefinition>();
    for (const d of featureDefs) defMap.set(d.key, d);

    const required = resolveFeatureDependencies([featureKey], featureDefs);
    for (const reqKey of required) {
      const isTarget = reqKey === featureKey;
      const flagSource = isTarget ? source : 'dependency';
      db.prepare(`
        INSERT INTO feature_flags (key, enabled, source, updated_at)
        VALUES (?, 1, ?, ?)
        ON CONFLICT(key) DO UPDATE SET
          enabled = 1,
          source = CASE WHEN source = 'user' THEN 'user' ELSE excluded.source END,
          updated_at = excluded.updated_at
      `).run(reqKey, flagSource, now);
    }
  } else {
    // Disabling a feature sets enabled = 0 (hides it, never deletes data)
    db.prepare(`
      INSERT INTO feature_flags (key, enabled, source, updated_at)
      VALUES (?, 0, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        enabled = 0,
        source = excluded.source,
        updated_at = excluded.updated_at
    `).run(featureKey, source, now);
  }
}

export function setMultipleFeatureFlags(
  db: SqliteDatabase,
  flags: Array<{ key: string; enabled: boolean; source?: 'industry' | 'user' | 'dependency' }>,
  templatesDir?: string
): void {
  const tx = db.transaction(() => {
    for (const flag of flags) {
      setFeatureFlag(db, flag.key, flag.enabled, flag.source || 'user', templatesDir);
    }
  });
  tx();
}

export function getCompanyProfile(db: SqliteDatabase): CompanyProfile | null {
  const row = db.prepare('SELECT * FROM company_profile WHERE id = 1').get() as any;
  if (!row) return null;
  return {
    id: row.id,
    entityType: row.entity_type,
    industryKey: row.industry_key,
    accountingBasis: row.accounting_basis,
    fyStartMonth: row.fy_start_month,
    gstRegistered: row.gst_registered === 1,
    gstScheme: row.gst_scheme,
    tdsApplicable: row.tds_applicable === 1,
    auditApplicable: row.audit_applicable === 1,
    stateCode: row.state_code,
    pan: row.pan,
    tan: row.tan,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function setCompanyProfile(db: SqliteDatabase, profile: Partial<CompanyProfile>): void {
  const now = new Date().toISOString();
  const existing = getCompanyProfile(db);

  if (!existing) {
    db.prepare(`
      INSERT INTO company_profile (
        id, entity_type, industry_key, accounting_basis, fy_start_month,
        gst_registered, gst_scheme, tds_applicable, audit_applicable,
        state_code, pan, tan, created_at, updated_at
      ) VALUES (
        1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `).run(
      profile.entityType || 'PROPRIETORSHIP',
      profile.industryKey || 'proprietor_generic',
      profile.accountingBasis || 'accrual',
      profile.fyStartMonth || 4,
      profile.gstRegistered ? 1 : 0,
      profile.gstScheme || null,
      profile.tdsApplicable ? 1 : 0,
      profile.auditApplicable ? 1 : 0,
      profile.stateCode || null,
      profile.pan || null,
      profile.tan || null,
      now,
      now
    );
  } else {
    db.prepare(`
      UPDATE company_profile SET
        entity_type = COALESCE(?, entity_type),
        industry_key = COALESCE(?, industry_key),
        accounting_basis = COALESCE(?, accounting_basis),
        fy_start_month = COALESCE(?, fy_start_month),
        gst_registered = COALESCE(?, gst_registered),
        gst_scheme = COALESCE(?, gst_scheme),
        tds_applicable = COALESCE(?, tds_applicable),
        audit_applicable = COALESCE(?, audit_applicable),
        state_code = COALESCE(?, state_code),
        pan = COALESCE(?, pan),
        tan = COALESCE(?, tan),
        updated_at = ?
      WHERE id = 1
    `).run(
      profile.entityType,
      profile.industryKey,
      profile.accountingBasis,
      profile.fyStartMonth,
      profile.gstRegistered !== undefined ? (profile.gstRegistered ? 1 : 0) : null,
      profile.gstScheme,
      profile.tdsApplicable !== undefined ? (profile.tdsApplicable ? 1 : 0) : null,
      profile.auditApplicable !== undefined ? (profile.auditApplicable ? 1 : 0) : null,
      profile.stateCode,
      profile.pan,
      profile.tan,
      now
    );
  }
}
