/**
 * LekhaPro: Period Lock Dates Engine Guard
 * Rule: Strictly < 300 lines.
 * Rule: Single SQLite transaction for writes.
 * 
 * Spec:
 * - books_locked_till and per-voucher-type lock dates
 * - Prohibits posting, modifying or cancelling vouchers on or before lock date
 * - Password-protected override with every override audited
 */

import * as crypto from 'crypto';
import type { SqliteDatabase } from '../db/types';
import { withAudit } from './audit/withAudit';
import { hashPassword, verifyPassword } from './auth/authEngine';

/** The lock-date override password uses the same scrypt hashing as a login. */
export function hashLockPassword(password: string): string {
  return hashPassword(password.trim());
}

/**
 * Older company files stored a plain SHA-256 hex value. Those keep working so
 * an existing lock password is never silently invalidated.
 */
export function verifyLockPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  if (storedHash.includes(':')) return verifyPassword(password.trim(), storedHash);
  const legacy = crypto.createHash('sha256').update(password.trim()).digest('hex');
  return legacy === storedHash;
}

export interface LockSettings {
  books_locked_till: string | null;
  hasPassword: boolean;
  voucherTypeLocks: Array<{ voucher_type_id: string; locked_till: string }>;
}

export function getLockSettings(db: SqliteDatabase): LockSettings {
  const row = db.prepare('SELECT books_locked_till, override_password_hash FROM lock_dates WHERE id = ?').get('current') as {
    books_locked_till: string | null;
    override_password_hash: string | null;
  } | undefined;

  const vLocks = db.prepare('SELECT voucher_type_id, locked_till FROM voucher_type_locks').all() as Array<{
    voucher_type_id: string;
    locked_till: string;
  }>;

  return {
    books_locked_till: row?.books_locked_till || null,
    hasPassword: Boolean(row?.override_password_hash),
    voucherTypeLocks: vLocks || []
  };
}

export function setBooksLockDate(
  db: SqliteDatabase,
  lockedTill: string | null,
  overridePassword?: string,
  userId: string = 'admin'
): boolean {
  const before = getLockSettings(db);
  const pwdHash = overridePassword ? hashLockPassword(overridePassword) : undefined;

  return withAudit({
    db,
    entityType: 'setting',
    entityId: 'books_lock',
    action: 'SETTING',
    loadBefore: () => before,
    operation: () => {
      if (pwdHash !== undefined) {
        db.prepare(`
          INSERT INTO lock_dates (id, books_locked_till, override_password_hash, updated_at)
          VALUES ('current', ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(id) DO UPDATE SET
            books_locked_till = excluded.books_locked_till,
            override_password_hash = excluded.override_password_hash,
            updated_at = CURRENT_TIMESTAMP
        `).run(lockedTill, pwdHash);
      } else {
        db.prepare(`
          INSERT INTO lock_dates (id, books_locked_till, updated_at)
          VALUES ('current', ?, CURRENT_TIMESTAMP)
          ON CONFLICT(id) DO UPDATE SET
            books_locked_till = excluded.books_locked_till,
            updated_at = CURRENT_TIMESTAMP
        `).run(lockedTill);
      }
      return true;
    },
    loadAfter: () => getLockSettings(db),
    context: {
      userId,
      reason: lockedTill ? `Period locked till ${lockedTill}` : 'Period lock removed'
    }
  });
}

export function setVoucherTypeLock(
  db: SqliteDatabase,
  voucherTypeId: string,
  lockedTill: string | null,
  userId: string = 'admin'
): boolean {
  return withAudit({
    db,
    entityType: 'setting',
    entityId: `vt_lock_${voucherTypeId}`,
    action: 'SETTING',
    loadBefore: () => db.prepare('SELECT * FROM voucher_type_locks WHERE voucher_type_id = ?').get(voucherTypeId),
    operation: () => {
      if (lockedTill) {
        db.prepare(`
          INSERT INTO voucher_type_locks (voucher_type_id, locked_till, updated_at)
          VALUES (?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(voucher_type_id) DO UPDATE SET
            locked_till = excluded.locked_till,
            updated_at = CURRENT_TIMESTAMP
        `).run(voucherTypeId, lockedTill);
      } else {
        db.prepare('DELETE FROM voucher_type_locks WHERE voucher_type_id = ?').run(voucherTypeId);
      }
      return true;
    },
    loadAfter: () => db.prepare('SELECT * FROM voucher_type_locks WHERE voucher_type_id = ?').get(voucherTypeId),
    context: {
      userId,
      reason: lockedTill ? `Voucher type ${voucherTypeId} locked till ${lockedTill}` : `Voucher type ${voucherTypeId} lock removed`
    }
  });
}

export interface CheckLockParams {
  voucherDate: string;
  voucherTypeId?: string;
  voucherId?: string;
  overridePassword?: string;
  overrideReason?: string;
  userId?: string;
}

export function assertVoucherNotLocked(db: SqliteDatabase, params: CheckLockParams): void {
  const { voucherDate, voucherTypeId, voucherId, overridePassword, overrideReason, userId } = params;

  // 1. Check Global Books Lock Date
  const globalRow = db.prepare('SELECT books_locked_till, override_password_hash FROM lock_dates WHERE id = ?').get('current') as {
    books_locked_till: string | null;
    override_password_hash: string | null;
  } | undefined;

  if (globalRow?.books_locked_till && voucherDate <= globalRow.books_locked_till) {
    handleLockedDate(db, {
      lockName: 'Books',
      lockedTill: globalRow.books_locked_till,
      passwordHash: globalRow.override_password_hash,
      voucherDate,
      voucherId,
      overridePassword,
      overrideReason,
      userId
    });
  }

  // 2. Check Per-Voucher-Type Lock
  if (voucherTypeId) {
    const vtLock = db.prepare('SELECT locked_till FROM voucher_type_locks WHERE voucher_type_id = ?').get(voucherTypeId) as {
      locked_till: string;
    } | undefined;

    if (vtLock && voucherDate <= vtLock.locked_till) {
      handleLockedDate(db, {
        lockName: `Voucher Type (${voucherTypeId})`,
        lockedTill: vtLock.locked_till,
        passwordHash: globalRow?.override_password_hash || null,
        voucherDate,
        voucherId,
        overridePassword,
        overrideReason,
        userId
      });
    }
  }
}

function handleLockedDate(
  db: SqliteDatabase,
  opts: {
    lockName: string;
    lockedTill: string;
    passwordHash: string | null;
    voucherDate: string;
    voucherId?: string;
    overridePassword?: string;
    overrideReason?: string;
    userId?: string;
  }
): void {
  const { lockName, lockedTill, passwordHash, voucherDate, voucherId, overridePassword, overrideReason, userId } = opts;

  // If password override is configured and provided
  if (passwordHash && overridePassword) {
    if (verifyLockPassword(overridePassword, passwordHash)) {
      // Valid password override! Log to lock_override_logs
      const logId = `ovr_${crypto.randomUUID()}`;
      const reason = overrideReason || 'Authorized password override';
      const uid = userId || 'admin';

      db.prepare(`
        INSERT INTO lock_override_logs (id, voucher_id, voucher_date, locked_till, reason, user_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(logId, voucherId || null, voucherDate, lockedTill, reason, uid);

      return; // Allowed through override
    }
    throw new Error(`Period lock override failed: Invalid password. ${lockName} is locked till ${lockedTill}.`);
  }

  throw new Error(
    `${lockName} is locked till ${lockedTill}. Posting, altering or cancelling vouchers on or before ${lockedTill} is prohibited (Voucher Date: ${voucherDate}).`
  );
}
