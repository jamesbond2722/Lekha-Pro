/**
 * LekhaPro: Frontend Feature Flags & Company Profile Service
 * Rule: Strictly < 300 lines.
 */

import { getDbBridge } from './dbBridge';

export interface FeatureFlagRecord {
  key: string;
  enabled: boolean;
  source: 'industry' | 'user' | 'dependency';
  updatedAt: string;
}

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

export async function fetchFeatureFlags(): Promise<Record<string, FeatureFlagRecord>> {
  const db = getDbBridge();
  if (db) {
    try {
      const res = await db.query('feature:getAll');
      return res || {};
    } catch (err) {
      console.error('Failed to fetch feature flags:', err);
    }
  }
  return {};
}

export async function checkFeatureEnabled(key: string): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('feature:isEnabled', { key });
    } catch (err) {
      console.error(`Failed to check feature flag "${key}":`, err);
    }
  }
  return false;
}

export async function updateFeatureFlag(
  key: string,
  enabled: boolean,
  source: 'industry' | 'user' | 'dependency' = 'user'
): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      await db.query('feature:set', { key, enabled, source });
      return true;
    } catch (err) {
      console.error(`Failed to set feature flag "${key}":`, err);
    }
  }
  return false;
}

export async function fetchCompanyProfile(): Promise<CompanyProfile | null> {
  const db = getDbBridge();
  if (db) {
    try {
      return await db.query('profile:get');
    } catch (err) {
      console.error('Failed to fetch company profile:', err);
    }
  }
  return null;
}

export async function updateCompanyProfile(profile: Partial<CompanyProfile>): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      await db.query('profile:set', profile);
      return true;
    } catch (err) {
      console.error('Failed to update company profile:', err);
    }
  }
  return false;
}

export async function fetchFeatureDefinitions(): Promise<FeatureDefinition[]> {
  const db = getDbBridge();
  if (db) {
    try {
      return (await db.query('feature:getDefinitions')) || [];
    } catch (err) {
      console.error('Failed to fetch feature definitions:', err);
    }
  }
  return [];
}

export async function resetFeaturesToIndustry(): Promise<boolean> {
  const db = getDbBridge();
  if (db) {
    try {
      await db.query('feature:resetToIndustry');
      return true;
    } catch (err) {
      console.error('Failed to reset features to industry defaults:', err);
    }
  }
  return false;
}

export async function fetchIndustryManifests(): Promise<Record<string, IndustryManifest>> {
  const db = getDbBridge();
  if (db) {
    try {
      return (await db.query('industry:getAll')) || {};
    } catch (err) {
      console.error('Failed to fetch industry manifests:', err);
    }
  }
  return {};
}
