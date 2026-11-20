/**
 * LekhaPro: Frontend Lock Date Service
 * Rule: Strictly < 300 lines.
 */

export interface LockSettings {
  books_locked_till: string | null;
  hasPassword: boolean;
  voucherTypeLocks: Array<{ voucher_type_id: string; locked_till: string }>;
}

export interface LockOverrideLog {
  id: string;
  voucher_id: string | null;
  voucher_date: string;
  locked_till: string;
  reason: string;
  user_id: string;
  created_at: string;
}

export async function fetchLockSettings(): Promise<LockSettings> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    try {
      const res = await win.db.query('lock:getSettings');
      return res || { books_locked_till: null, hasPassword: false, voucherTypeLocks: [] };
    } catch (err) {
      console.error('Failed to fetch lock settings:', err);
    }
  }
  return { books_locked_till: null, hasPassword: false, voucherTypeLocks: [] };
}

export async function saveBooksLockDate(params: {
  lockedTill: string | null;
  overridePassword?: string;
  userId?: string;
}): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('lock:setBooksLock', params);
  }
  return false;
}

export async function saveVoucherTypeLock(params: {
  voucherTypeId: string;
  lockedTill: string | null;
  userId?: string;
}): Promise<boolean> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('lock:setVoucherTypeLock', params);
  }
  return false;
}

export async function fetchLockOverrideLogs(): Promise<LockOverrideLog[]> {
  const win = typeof window !== 'undefined' ? (window as any) : null;
  if (win && win.db) {
    return await win.db.query('lock:getOverrideLogs');
  }
  return [];
}
