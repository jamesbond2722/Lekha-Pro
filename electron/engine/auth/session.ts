/**
 * LekhaPro: the one login session held in the main process.
 *
 * Screens ask the main process who is logged in; they never decide it
 * themselves. Every write handler calls requirePermission() before touching
 * data, so hiding a button in the interface is cosmetic only.
 */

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

export const PLACEHOLDER_OWNER: SessionUser = {
  userId: 'local-owner',
  username: 'owner',
  displayName: 'Owner',
  role: 'Owner',
  isPlaceholder: true
};

export function startSession(user: SessionUser): SessionUser {
  currentSession = { ...user };
  return currentSession;
}

export function endSession(): void {
  currentSession = null;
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
