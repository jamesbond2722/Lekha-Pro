/**
 * electron/engine/vouchers/draftRecoveryEngine.ts
 * ---------------------------------------------------------------------------
 * Phase 1B Safety Net (F4.2):
 *   - Persists unposted voucher form snapshots in SQLite `app_settings`
 *     (never localStorage).
 *   - Never posts accounting entries, never consumes voucher series numbers,
 *     and never writes audit_log rows (keeps edit log clean, RC-14).
 *   - Deleted immediately on Discard or successful Save.
 * ---------------------------------------------------------------------------
 */

import type { SqliteDatabase } from '../../db/types';
import { getAppSetting, setAppSetting } from '../../db/queries/appSettingsQueries';

export interface RecoveryDraftSnapshot {
  companyId: string;
  voucherType: string;
  partyName: string;
  totalPaise: number;
  savedAt: string;
  draftPayload: Record<string, unknown>;
}

const KEY_PREFIX = 'voucher_recovery_draft:';

function buildRecoveryKey(companyId: string): string {
  const safeId = String(companyId || 'default').trim();
  return `${KEY_PREFIX}${safeId}`;
}

export function saveRecoveryDraft(
  appDb: SqliteDatabase,
  snapshot: Omit<RecoveryDraftSnapshot, 'savedAt'> & { savedAt?: string },
): RecoveryDraftSnapshot {
  const normalized: RecoveryDraftSnapshot = {
    companyId: String(snapshot.companyId || 'default'),
    voucherType: String(snapshot.voucherType || 'Voucher'),
    partyName: String(snapshot.partyName || ''),
    totalPaise: Math.round(Number(snapshot.totalPaise || 0)),
    savedAt: snapshot.savedAt || new Date().toISOString(),
    draftPayload: snapshot.draftPayload ?? {},
  };
  setAppSetting(appDb, buildRecoveryKey(normalized.companyId), JSON.stringify(normalized));
  return normalized;
}

export function loadRecoveryDraft(
  appDb: SqliteDatabase,
  companyId: string,
): RecoveryDraftSnapshot | null {
  const raw = getAppSetting(appDb, buildRecoveryKey(companyId));
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<RecoveryDraftSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !parsed.draftPayload) return null;
    return {
      companyId: String(parsed.companyId || companyId),
      voucherType: String(parsed.voucherType || 'Voucher'),
      partyName: String(parsed.partyName || ''),
      totalPaise: Math.round(Number(parsed.totalPaise || 0)),
      savedAt: String(parsed.savedAt || new Date().toISOString()),
      draftPayload: parsed.draftPayload as Record<string, unknown>,
    };
  } catch {
    return null;
  }
}

export function clearRecoveryDraft(appDb: SqliteDatabase, companyId: string): void {
  setAppSetting(appDb, buildRecoveryKey(companyId), '');
}
