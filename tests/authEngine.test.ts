import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, checkPermission } from '../electron/engine/auth/authEngine';

describe('authEngine cryptographic tests', () => {
  it('hashes passwords using scrypt with random salt', () => {
    const pwd = 'Secr3tPassword!2026';
    const hash1 = hashPassword(pwd);
    const hash2 = hashPassword(pwd);

    expect(hash1).not.toBe(hash2); // Different salts
    expect(hash1).toContain(':');
    expect(verifyPassword(pwd, hash1)).toBe(true);
    expect(verifyPassword(pwd, hash2)).toBe(true);
    expect(verifyPassword('WrongPassword', hash1)).toBe(false);
  });

  it('enforces RBAC permissions correctly for all roles', () => {
    // Owner
    expect(checkPermission('Owner', 'pnl').allowed).toBe(true);
    expect(checkPermission('Owner', 'manageUsers').allowed).toBe(true);

    // Auditor
    expect(checkPermission('Auditor', 'pnl').allowed).toBe(true);
    expect(checkPermission('Auditor', 'editLog').allowed).toBe(true);
    expect(checkPermission('Auditor', 'postVoucher').allowed).toBe(false);

    // Accountant
    expect(checkPermission('Accountant', 'postVoucher').allowed).toBe(true);
    expect(checkPermission('Accountant', 'manageUsers').allowed).toBe(false);

    // DataEntry
    expect(checkPermission('DataEntry', 'vouchers').allowed).toBe(true);
    expect(checkPermission('DataEntry', 'daybook').allowed).toBe(true);
    expect(checkPermission('DataEntry', 'pnl').allowed).toBe(false);
    expect(checkPermission('DataEntry', 'balanceSheet').allowed).toBe(false);
  });
});
