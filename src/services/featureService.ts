/**
 * LekhaPro: Frontend Feature Flags & Company Profile Service
 * Rule: Strictly < 300 lines.
 */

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
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('feature:getAll');
      return res || {};
    } catch (err) {
      console.error('Failed to fetch feature flags:', err);
    }
  }
  return {};
}

export async function checkFeatureEnabled(key: string): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      return await win.db.query('feature:isEnabled', { key });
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
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('feature:set', { key, enabled, source });
      return res?.success === true;
    } catch (err) {
      console.error(`Failed to set feature flag "${key}":`, err);
    }
  }
  return false;
}

export async function fetchCompanyProfile(): Promise<CompanyProfile | null> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      return await win.db.query('profile:get');
    } catch (err) {
      console.error('Failed to fetch company profile:', err);
    }
  }
  return null;
}

export async function updateCompanyProfile(profile: Partial<CompanyProfile>): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('profile:set', profile);
      return res?.success === true;
    } catch (err) {
      console.error('Failed to update company profile:', err);
    }
  }
  return false;
}

export async function fetchFeatureDefinitions(): Promise<FeatureDefinition[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      return (await win.db.query('feature:getDefinitions')) || [];
    } catch (err) {
      console.error('Failed to fetch feature definitions:', err);
    }
  }
  return [];
}

export async function resetFeaturesToIndustry(): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('feature:resetToIndustry');
      return res?.success === true;
    } catch (err) {
      console.error('Failed to reset features to industry defaults:', err);
    }
  }
  return false;
}

export async function fetchIndustryManifests(): Promise<Record<string, IndustryManifest>> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      return (await win.db.query('industry:getAll')) || {};
    } catch (err) {
      console.error('Failed to fetch industry manifests:', err);
    }
  }
  return {};
}
