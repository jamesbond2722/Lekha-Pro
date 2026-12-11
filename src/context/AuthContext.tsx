import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authClient, type AuthUser, type UserRole } from '../services/authClient';

export type AuthPhase = 'loading' | 'setup' | 'locked' | 'mustChange' | 'unlocked';

export type StartTarget =
  | { mode: 'company'; filePath: string; name?: string }
  | { mode: 'create' }
  | { mode: 'welcome' };

interface AuthContextValue {
  phase: AuthPhase;
  user: AuthUser | null;
  error: string | null;
  serviceError: string | null;
  notice: string | null;
  busy: boolean;
  isManageUsersOpen: boolean;
  openManageUsers: () => void;
  closeManageUsers: () => void;
  refresh: () => Promise<void>;
  login: (username: string, password: string, target?: StartTarget | null) => Promise<void>;
  consumePostLoginAction: () => 'create' | null;
  setup: (input: { fullName: string; username: string; password: string }) => Promise<string>;
  finishSetup: () => void;
  skipSetup: () => Promise<void>;
  lock: () => void;
  startSetup: () => void;
  changePassword: (newPassword: string) => Promise<void>;
  recover: (username: string, recoveryKey: string, newPassword: string) => Promise<void>;
  applyRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [phase, setPhase] = useState<AuthPhase>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isManageUsersOpen, setIsManageUsersOpen] = useState(false);
  // Kept only in memory, for the one screen that asks a new user to choose
  // their own password straight after the temporary one was accepted.
  const pendingPassword = useRef<string>('');
  const postLoginAction = useRef<'create' | null>(null);

const LOCAL_OWNER: AuthUser = {
  userId: 'local-owner',
  username: 'owner',
  displayName: 'Owner',
  role: 'Owner',
  isPlaceholder: true
};

  const refresh = useCallback(async () => {
    setError(null);
    setServiceError(null);
    try {
      const status = await authClient.status();
      setUser(status.user || LOCAL_OWNER);
      setPhase('unlocked');
    } catch {
      // Even if auth bridge fails on a non-desktop preview, keep startup usable and check company on open
      setUser(LOCAL_OWNER);
      setPhase('unlocked');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onSessionSync = () => void refresh();
    window.addEventListener('lekhapro_refresh_session', onSessionSync);
    return () => window.removeEventListener('lekhapro_refresh_session', onSessionSync);
  }, [refresh]);

  const login = useCallback(async (username: string, password: string, target?: StartTarget | null) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    postLoginAction.current = null;
    try {
      const companyPath = target?.mode === 'company' ? target.filePath : undefined;
      const result = await authClient.login(username, password, companyPath);
      const db = typeof window !== 'undefined' ? (window as any).lekhaDb : null;

      if (target?.mode === 'company' && db?.openCompany) {
        const openRes = await db.openCompany(target.filePath);
        if (!openRes?.success) {
          void authClient.lock().catch(() => {});
          setUser(null);
          setPhase('locked');
          setError(openRes?.error || 'Could not open that company.');
          return;
        }
        try {
          const fresh = await authClient.status();
          if (fresh.user) result.user = fresh.user;
        } catch {}
      } else if ((target?.mode === 'create' || target?.mode === 'welcome') && db?.closeCompany) {
        await db.closeCompany();
        if (target.mode === 'create') {
          postLoginAction.current = 'create';
        }
      }

      setUser(result.user);
      pendingPassword.current = password;
      setPhase(result.mustChangePassword ? 'mustChange' : 'unlocked');
    } catch (err: any) {
      setError(err?.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }, []);

  const setup = useCallback(
    async (input: { fullName: string; username: string; password: string }) => {
      setBusy(true);
      setError(null);
      try {
        const result = await authClient.setupOwner(input);
        setUser(result.user);
        return result.recoveryKey;
      } catch (err: any) {
        setError(err?.message || 'The Owner account could not be created.');
        throw err;
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const finishSetup = useCallback(() => {
    setError(null);
    setPhase('unlocked');
  }, []);

  const skipSetup = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await authClient.skipSetup();
      setUser({
        userId: 'local-owner',
        username: 'owner',
        displayName: 'Owner',
        role: 'Owner',
        isPlaceholder: true
      });
      setPhase('unlocked');
    } catch (err: any) {
      setError(err?.message || 'The password could not be skipped.');
    } finally {
      setBusy(false);
    }
  }, []);

  const lock = useCallback(() => {
    setUser(LOCAL_OWNER);
    setNotice(null);
    setError(null);
    setPhase('unlocked');
    window.dispatchEvent(new CustomEvent('lekhapro_lock_active_company'));
  }, []);

  const startSetup = useCallback(() => {
    setError(null);
    setNotice(null);
    setPhase('setup');
  }, []);

  const changePassword = useCallback(
    async (newPassword: string) => {
      setBusy(true);
      setError(null);
      try {
        await authClient.changePassword(pendingPassword.current, newPassword);
        pendingPassword.current = '';
        setNotice('Your password has been changed.');
        setPhase('unlocked');
      } catch (err: any) {
        setError(err?.message || 'The password could not be changed.');
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const recover = useCallback(
    async (username: string, recoveryKey: string, newPassword: string) => {
      setBusy(true);
      setError(null);
      setNotice(null);
      try {
        await authClient.recoverPassword(username, recoveryKey, newPassword);
        setNotice('The password has been reset. Sign in with the new password.');
      } catch (err: any) {
        setError(err?.message || 'The password could not be reset.');
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const applyRole = useCallback((role: UserRole) => {
    setUser((current) => (current ? { ...current, role } : current));
  }, []);

  const value: AuthContextValue = {
    phase,
    user,
    error,
    serviceError,
    notice,
    busy,
    isManageUsersOpen,
    openManageUsers: () => setIsManageUsersOpen(true),
    closeManageUsers: () => setIsManageUsersOpen(false),
    refresh,
    login,
    consumePostLoginAction: () => {
      const act = postLoginAction.current;
      postLoginAction.current = null;
      return act;
    },
    setup,
    finishSetup,
    skipSetup,
    lock,
    startSetup,
    changePassword,
    recover,
    applyRole
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const useOptionalAuth = () => useContext(AuthContext);
