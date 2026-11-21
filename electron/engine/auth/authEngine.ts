/**
 * LekhaPro: Offline Cryptographic Authentication & RBAC Engine
 * Uses Node.js crypto.scryptSync with random salt for password hashing.
 * Rules: Strictly < 300 lines, integer/offline only.
 */

import crypto from 'crypto';

export type UserRole = 'Owner' | 'Accountant' | 'Auditor' | 'DataEntry';

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  createdAt: string;
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Hashes a plaintext password using crypto.scryptSync with a 16-byte cryptographically secure salt.
 */
export function hashPassword(plaintext: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(plaintext, salt, 32);
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored salt:hash string.
 */
export function verifyPassword(plaintext: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedKeyHex] = parts;
    const derivedKey = crypto.scryptSync(plaintext, salt, 32);
    return crypto.timingSafeEqual(
      Buffer.from(derivedKey.toString('hex'), 'hex'),
      Buffer.from(expectedKeyHex, 'hex')
    );
  } catch {
    return false;
  }
}

/**
 * Validates whether a given user role is permitted to execute an action or view a report.
 */
export function checkPermission(role: UserRole, actionOrView: string): PermissionCheckResult {
  // Owner has unrestricted access
  if (role === 'Owner') {
    return { allowed: true };
  }

  // Auditor has read-only access to all reports and edit log; cannot post vouchers or change masters
  if (role === 'Auditor') {
    const disallowedAuditorActions = ['postVoucher', 'createMaster', 'alterMaster', 'yearEndClosing', 'deleteCompany'];
    if (disallowedAuditorActions.includes(actionOrView)) {
      return { allowed: false, reason: 'Auditor role is restricted to read-only inspection and audit logs.' };
    }
    return { allowed: true };
  }

  // Accountant has full accounting capabilities except system settings and closing override
  if (role === 'Accountant') {
    const disallowedAccountantActions = ['systemSettings', 'overrideLockDate', 'manageUsers'];
    if (disallowedAccountantActions.includes(actionOrView)) {
      return { allowed: false, reason: 'Only the Company Owner can modify security settings or manage users.' };
    }
    return { allowed: true };
  }

  // DataEntry can only enter vouchers and view DayBook; cannot view Profit & Loss, Balance Sheet, or alter masters
  if (role === 'DataEntry') {
    const restrictedViewsForDataEntry = ['pnl', 'balanceSheet', 'capitalNote', 'yearEndClosing', 'editLog', 'plugins'];
    if (restrictedViewsForDataEntry.includes(actionOrView)) {
      return { allowed: false, reason: 'DataEntry role is not authorized to view financial statements or audit logs.' };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: 'Unknown user role' };
}
