import type { Company, PluginSettings } from '../../types';

export function isProfileIncomplete(
  company: Company | null | undefined,
  prefs: Partial<PluginSettings> | undefined
): boolean {
  if (!company) return false;
  if (!(company.tradeName || '').trim()) return true;
  if (!(company.address || '').trim()) return true;
  if (!(company.state || '').trim()) return true;
  if (!prefs?.gstStatus) return true;
  if (!prefs?.turnoverBand) return true;
  return false;
}

export function shouldShowOnboardingGate(opts: {
  hasCompany: boolean;
  anyModalOpen: boolean;
  activeCompany: Company | null | undefined;
  pluginSettings: Partial<PluginSettings> | undefined;
}): boolean {
  const { hasCompany, anyModalOpen, activeCompany, pluginSettings } = opts;
  if (!hasCompany || anyModalOpen) return false;
  const status = pluginSettings?.onboardingStatus;
  if (status === 'done' || status === 'skipped') return false;
  return status === 'pending' || isProfileIncomplete(activeCompany, pluginSettings);
}
