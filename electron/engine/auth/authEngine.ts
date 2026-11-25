/**
 * LekhaPro: Offline Authentication & Permission Rules
 * Uses Node.js crypto.scryptSync with a random salt for password hashing.
 * Rule: Strictly < 300 lines, integer/offline only.
 */

import crypto from 'crypto';

export type UserRole = 'Owner' | 'Accountant' | 'Auditor' | 'DataEntry';

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * The one list of things a person can be allowed to do. Every backend handler
 * checks one of these names (Design D4.3), so hiding a button is never the
 * only protection.
 */
export type Permission =
  | 'voucher.create'
  | 'voucher.cancel'
  | 'master.create'
  | 'master.alter'
  | 'master.delete'
  | 'report.dayBook'
  | 'report.trialBalance'
  | 'report.pnl'
  | 'report.balanceSheet'
  | 'report.stockSummary'
  | 'report.gst'
  | 'report.capitalNote'
  | 'backup.create'
  | 'backup.restore'
  | 'lockDate.manage'
  | 'users.manage'
  | 'settings.manage'
  | 'audit.view'
  | 'company.create'
  | 'company.delete';

const ALL_PERMISSIONS: Permission[] = [
  'voucher.create',
  'voucher.cancel',
  'master.create',
  'master.alter',
  'master.delete',
  'report.dayBook',
  'report.trialBalance',
  'report.pnl',
  'report.balanceSheet',
  'report.stockSummary',
  'report.gst',
  'report.capitalNote',
  'backup.create',
  'backup.restore',
  'lockDate.manage',
  'users.manage',
  'settings.manage',
  'audit.view',
  'company.create',
  'company.delete'
];

const READ_ONLY_REPORTS: Permission[] = [
  'report.dayBook',
  'report.trialBalance',
  'report.pnl',
  'report.balanceSheet',
  'report.stockSummary',
  'report.gst',
  'report.capitalNote'
];

/** The role matrix from Design D4.2. */
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  Owner: ALL_PERMISSIONS,
  Accountant: [
    'voucher.create',
    'voucher.cancel',
    'master.create',
    'master.alter',
    'master.delete',
    'report.dayBook',
    'report.trialBalance',
    'report.pnl',
    'report.balanceSheet',
    'report.stockSummary',
    'report.gst',
    'report.capitalNote',
    'backup.create',
    'audit.view'
  ],
  // Auditor may look at everything financial but may not enter or change a thing.
  Auditor: [...READ_ONLY_REPORTS, 'audit.view'],
  // Data Entry enters vouchers, creates masters, and sees the Day Book and stock.
  DataEntry: ['voucher.create', 'master.create', 'report.dayBook', 'report.stockSummary']
};

/**
 * Older screens and tests use plain action words. They are mapped to the
 * permission names above so there is only one matrix to maintain.
 */
const LEGACY_ACTIONS: Record<string, Permission> = {
  postVoucher: 'voucher.create',
  vouchers: 'voucher.create',
  createMaster: 'master.create',
  alterMaster: 'master.alter',
  deleteMaster: 'master.delete',
  pnl: 'report.pnl',
  balanceSheet: 'report.balanceSheet',
  trialBalance: 'report.trialBalance',
  daybook: 'report.dayBook',
  dayBook: 'report.dayBook',
  stockSummary: 'report.stockSummary',
  gst: 'report.gst',
  capitalNote: 'report.capitalNote',
  editLog: 'audit.view',
  backup: 'backup.create',
  restoreBackup: 'backup.restore',
  yearEndClosing: 'lockDate.manage',
  overrideLockDate: 'lockDate.manage',
  manageUsers: 'users.manage',
  systemSettings: 'settings.manage',
  plugins: 'settings.manage',
  deleteCompany: 'company.delete',
  createCompany: 'company.create'
};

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

/** A password must be at least 8 characters, as promised in Design D4.1. */
export function validatePassword(password: string): PermissionCheckResult {
  if (typeof password !== 'string' || password.length < 8) {
    return { allowed: false, reason: 'The password must be at least 8 characters long.' };
  }
  return { allowed: true };
}

/** A one-time key the Owner writes down; it can reset a forgotten password. */
export function generateRecoveryKey(): string {
  const raw = crypto.randomBytes(10).toString('hex').toUpperCase();
  return raw.match(/.{4}/g)!.join('-');
}

export function normaliseRecoveryKey(key: string): string {
  return String(key || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Usernames are compared without regard to capitals or surrounding spaces. */
export function normaliseUsername(username: string): string {
  return String(username || '').trim().toLowerCase();
}

/**
 * Validates whether a given user role is permitted to execute an action or view a report.
 */
export function checkPermission(role: UserRole, actionOrView: string): PermissionCheckResult {
  const permission = (LEGACY_ACTIONS[actionOrView] || actionOrView) as Permission;

  if (!ALL_PERMISSIONS.includes(permission)) {
    return { allowed: false, reason: `Unknown permission "${actionOrView}".` };
  }

  const allowed = ROLE_PERMISSIONS[role];
  if (!allowed) {
    return { allowed: false, reason: 'Unknown user role' };
  }

  if (allowed.includes(permission)) {
    return { allowed: true };
  }

  return { allowed: false, reason: reasonFor(role, permission) };
}

function reasonFor(role: UserRole, permission: Permission): string {
  if (permission === 'users.manage') {
    return 'Only the Owner can manage users and passwords.';
  }
  if (permission === 'backup.restore') {
    return 'Only the Owner can restore a backup.';
  }
  if (permission === 'lockDate.manage') {
    return 'Only the Owner can change lock dates or close a financial year.';
  }
  if (permission === 'settings.manage') {
    return 'Only the Owner can change company settings.';
  }
  if (role === 'DataEntry' && permission.startsWith('report.')) {
    return 'Data Entry users cannot open financial statements.';
  }
  if (role === 'Auditor') {
    return 'Auditor role is read-only: it cannot enter or change data.';
  }
  return `${role} is not allowed to do this (${permission}).`;
}
