import type { SqliteDatabase } from '../types';
import {
  getFeatureFlags,
  setFeatureFlag,
  setMultipleFeatureFlags,
  getCompanyProfile,
  setCompanyProfile,
  isFeatureEnabled,
  loadFeatureDefinitions,
  resetFeaturesToIndustryDefault,
  FeatureFlagRecord,
  FeatureDefinition,
  CompanyProfile
} from '../../engine/featureFlags';

export function getFeatureDefinitionsQuery(): FeatureDefinition[] {
  return loadFeatureDefinitions();
}

export function resetFeaturesToIndustryQuery(db: SqliteDatabase): { success: boolean; enabledFeatures: string[] } {
  return resetFeaturesToIndustryDefault(db);
}

export function getFeatureFlagsQuery(db: SqliteDatabase): Record<string, FeatureFlagRecord> {
  return getFeatureFlags(db);
}

export function isFeatureEnabledQuery(db: SqliteDatabase, params: { key: string }): boolean {
  return isFeatureEnabled(db, params.key);
}

export function setFeatureFlagQuery(
  db: SqliteDatabase,
  params: { key: string; enabled: boolean; source?: 'industry' | 'user' | 'dependency' }
): { success: boolean } {
  setFeatureFlag(db, params.key, params.enabled, params.source || 'user');
  return { success: true };
}

export function setMultipleFeatureFlagsQuery(
  db: SqliteDatabase,
  params: { flags: Array<{ key: string; enabled: boolean; source?: 'industry' | 'user' | 'dependency' }> }
): { success: boolean } {
  setMultipleFeatureFlags(db, params.flags);
  return { success: true };
}

export function getCompanyProfileQuery(db: SqliteDatabase): CompanyProfile | null {
  return getCompanyProfile(db);
}

export function setCompanyProfileQuery(
  db: SqliteDatabase,
  params: Partial<CompanyProfile>
): { success: boolean } {
  setCompanyProfile(db, params);
  return { success: true };
}
