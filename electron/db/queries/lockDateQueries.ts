/**
 * LekhaPro: Lock Date Queries
 * Rule: Strictly < 300 lines.
 */

import type { SqliteDatabase } from '../types';
import {
  getLockSettings,
  setBooksLockDate,
  setVoucherTypeLock,
  type LockSettings
} from '../../engine/lockDates';

export function getLockSettingsQuery(db: SqliteDatabase): LockSettings {
  return getLockSettings(db);
}

export function setBooksLockDateQuery(
  db: SqliteDatabase,
  params: { lockedTill: string | null; overridePassword?: string; userId?: string }
): boolean {
  return setBooksLockDate(db, params.lockedTill, params.overridePassword, params.userId);
}

export function setVoucherTypeLockQuery(
  db: SqliteDatabase,
  params: { voucherTypeId: string; lockedTill: string | null; userId?: string }
): boolean {
  return setVoucherTypeLock(db, params.voucherTypeId, params.lockedTill, params.userId);
}

export function getLockOverrideLogsQuery(db: SqliteDatabase): Array<{
  id: string;
  voucher_id: string | null;
  voucher_date: string;
  locked_till: string;
  reason: string;
  user_id: string;
  created_at: string;
}> {
  return db
    .prepare('SELECT * FROM lock_override_logs ORDER BY created_at DESC LIMIT 100')
    .all() as any[];
}
