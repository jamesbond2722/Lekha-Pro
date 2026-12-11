import type { AppLanguage } from '../types';
import { KN_MASTER_NAMES } from './kn_masters';
import { HI_MASTER_NAMES } from './hi_masters';
import { REGIONAL_MASTER_NAMES } from './regional_masters';

function normalizeIndex(src: Record<string, string>): Map<string, string> {
  const m = new Map<string, string>();
  for (const [k, v] of Object.entries(src)) {
    m.set(k.trim().toLowerCase(), v);
  }
  return m;
}

const INDEXED_MASTERS: Partial<Record<AppLanguage, Map<string, string>>> = {
  kn: normalizeIndex(KN_MASTER_NAMES),
  hi: normalizeIndex(HI_MASTER_NAMES),
  mr: normalizeIndex(REGIONAL_MASTER_NAMES.mr || {}),
  ta: normalizeIndex(REGIONAL_MASTER_NAMES.ta || {}),
  te: normalizeIndex(REGIONAL_MASTER_NAMES.te || {}),
  gu: normalizeIndex(REGIONAL_MASTER_NAMES.gu || {}),
  bn: normalizeIndex(REGIONAL_MASTER_NAMES.bn || {}),
  ml: normalizeIndex(REGIONAL_MASTER_NAMES.ml || {})
};

export function findCuratedMasterName(lang: AppLanguage, name: string): string | undefined {
  return INDEXED_MASTERS[lang]?.get(name.trim().toLowerCase());
}
