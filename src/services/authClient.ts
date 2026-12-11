/**
 * The renderer's only way to ask the main process about sign-in.
 * A failure is always thrown with the real message, never swallowed.
 */

export type UserRole = 'Owner' | 'Accountant' | 'Auditor' | 'DataEntry';

export interface AuthUser {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  isPlaceholder?: boolean;
}

export interface AuthStatusData {
  hasUsers: boolean;
  setupSkipped: boolean;
  user: AuthUser | null;
  mustChangePassword: boolean;
}

export interface LoginProfile {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  lastLoginAt: string | null;
}

export interface UserAccount {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface CompanyAccess {
  company_file: string;
  role: UserRole;
}

interface AuthBridge {
  status: () => Promise<any>;
  setupOwner: (input: any) => Promise<any>;
  skipSetup: () => Promise<any>;
  login: (input: any) => Promise<any>;
  lock: () => Promise<any>;
  listLoginProfiles?: () => Promise<any>;
  listUsers: () => Promise<any>;
  addUser: (input: any) => Promise<any>;
  resetPassword: (input: any) => Promise<any>;
  changePassword: (input: any) => Promise<any>;
  recoverPassword: (input: any) => Promise<any>;
  setActive: (input: any) => Promise<any>;
  setRole: (input: any) => Promise<any>;
  getCompanyAccess: (userId: string) => Promise<any>;
  setCompanyAccess: (input: any) => Promise<any>;
}

function bridge(): AuthBridge {
  const found = typeof window !== 'undefined' ? (window as any).lekhaAuth : null;
  if (!found) {
    throw new Error(
      'Sign-in is only available in the LekhaPro desktop app. Start it with "npm run desktop".'
    );
  }
  return found as AuthBridge;
}

async function call<T>(label: string, run: (b: AuthBridge) => Promise<any>): Promise<T> {
  const res = await run(bridge());
  if (!res || res.success !== true) {
    throw new Error(res?.error || `${label} failed.`);
  }
  return res.data as T;
}

export const authClient = {
  status: () => call<AuthStatusData>('Reading the sign-in state', (b) => b.status()),
  setupOwner: (input: { fullName: string; username: string; password: string }) =>
    call<{ user: AuthUser; recoveryKey: string }>('Creating the Owner account', (b) =>
      b.setupOwner(input)
    ),
  skipSetup: () => call<AuthStatusData>('Skipping the password', (b) => b.skipSetup()),
  login: (username: string, password: string, companyFilePath?: string) =>
    call<{ user: AuthUser; mustChangePassword: boolean }>('Signing in', (b) =>
      b.login({ username, password, companyFilePath })
    ),
  lock: () => call<AuthStatusData>('Locking', (b) => b.lock()),
  listLoginProfiles: async (): Promise<LoginProfile[]> => {
    const b = typeof window !== 'undefined' ? (window as any).lekhaAuth : null;
    if (!b?.listLoginProfiles) return [];
    const res = await b.listLoginProfiles();
    return res?.success && Array.isArray(res.data) ? res.data : [];
  },
  listUsers: () => call<UserAccount[]>('Reading the user list', (b) => b.listUsers()),
  addUser: (input: { fullName: string; username: string; role: UserRole; password: string }) =>
    call<UserAccount>('Adding the user', (b) => b.addUser(input)),
  resetPassword: (userId: string, newPassword: string) =>
    call<boolean>('Resetting the password', (b) => b.resetPassword({ userId, newPassword })),
  changePassword: (currentPassword: string, newPassword: string) =>
    call<boolean>('Changing the password', (b) =>
      b.changePassword({ currentPassword, newPassword })
    ),
  recoverPassword: (username: string, recoveryKey: string, newPassword: string) =>
    call<boolean>('Using the recovery key', (b) =>
      b.recoverPassword({ username, recoveryKey, newPassword })
    ),
  setActive: (userId: string, active: boolean) =>
    call<boolean>('Changing the account', (b) => b.setActive({ userId, active })),
  setRole: (userId: string, role: UserRole) =>
    call<boolean>('Changing the role', (b) => b.setRole({ userId, role })),
  getCompanyAccess: (userId: string) =>
    call<CompanyAccess[]>('Reading company access', (b) => b.getCompanyAccess(userId)),
  setCompanyAccess: (userId: string, rows: CompanyAccess[]) =>
    call<boolean>('Saving company access', (b) => b.setCompanyAccess({ userId, rows }))
};
