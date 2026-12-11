/**
 * LekhaPro: the one login session held in the main process.
 *
 * Screens ask the main process who is logged in; they never decide it
 * themselves. Every write handler calls requirePermission() before touching
 * data, so hiding a button in the interface is cosmetic only.
 */

import * as path from 'path';
import { checkPermission, type UserRole } from './authEngine';

export interface SessionUser {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  /** True when no password has been set up yet (the books are unprotected). */
  isPlaceholder?: boolean;
}

let currentSession: SessionUser | null = null;
const authorizedCompanies = new Set<string>();

function normalizeCompanyKey(companyPath: string): string {
  if (!companyPath) return '';
  try {
    return path.resolve(companyPath).replace(/[\\/]+/g, '/').toLowerCase();
  } catch {
    return companyPath.trim().replace(/[\\/]+/g, '/').toLowerCase();
  }
}

export const PLACEHOLDER_OWNER: SessionUser = {
  userId: 'local-owner',
  username: 'owner',
  displayName: 'Owner',
  role: 'Owner',
  isPlaceholder: true
};

export function startSession(user: SessionUser): SessionUser {
  authorizedCompanies.clear();
  currentSession = { ...user };
  return currentSession;
}

export function endSession(): void {
  authorizedCompanies.clear();
  currentSession = null;
}

export function authorizeSessionCompany(companyPath: string): void {
  const key = normalizeCompanyKey(companyPath);
  if (key) authorizedCompanies.add(key);
}

export function deauthorizeSessionCompany(companyPath?: string | null): void {
  if (!companyPath) {
    authorizedCompanies.clear();
    return;
  }
  const key = normalizeCompanyKey(companyPath);
  if (key) authorizedCompanies.delete(key);
}

export function isSessionCompanyAuthorized(companyPath: string): boolean {
  if (!currentSession) return false;
  if (currentSession.isPlaceholder) return true;
  const key = normalizeCompanyKey(companyPath);
  if (!key) return false;
  return authorizedCompanies.has(key);
}

export function getSession(): SessionUser | null {
  return currentSession ? { ...currentSession } : null;
}

/** Changes only the role (used when a company gives the user another role). */
export function setSessionRole(role: UserRole): void {
  if (currentSession) currentSession = { ...currentSession, role };
}

export function hasPermission(permission: string): boolean {
  if (!currentSession) return false;
  return checkPermission(currentSession.role, permission).allowed;
}

/**
 * Throws a plain-English Error when the logged-in person may not do this.
 * Handlers catch it and return { success: false, error }.
 */
export function requirePermission(permission: string): SessionUser {
  if (!currentSession) {
    throw new Error('Nobody is signed in. Sign in first.');
  }
  const result = checkPermission(currentSession.role, permission);
  if (!result.allowed) {
    throw new Error(result.reason || `${currentSession.role} is not allowed to do this.`);
  }
  return currentSession;
}
