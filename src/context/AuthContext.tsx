import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { authClient, type AuthUser, type UserRole } from '../services/authClient';

export type AuthPhase = 'loading' | 'setup' | 'locked' | 'mustChange' | 'unlocked';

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
  login: (username: string, password: string) => Promise<void>;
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

  const refresh = useCallback(async () => {
    setError(null);
    setServiceError(null);
    try {
      const status = await authClient.status();
      if (status.user) {
        setUser(status.user);
        setPhase('unlocked');
      } else if (!status.hasUsers && !status.setupSkipped) {
        setPhase('setup');
      } else if (!status.hasUsers) {
        setPhase('unlocked');
        setUser({
          userId: 'local-owner',
          username: 'owner',
          displayName: 'Owner',
          role: 'Owner',
          isPlaceholder: true
        });
      } else {
        setPhase('locked');
      }
    } catch (err: any) {
      setServiceError(err?.message || 'Sign-in could not be checked.');
      setPhase('locked');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await authClient.login(username, password);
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
    // There is nothing to lock when no password has been set yet.
    if (user?.isPlaceholder) return;
    setUser(null);
    setNotice(null);
    setError(null);
    setPhase('locked');
    void authClient.lock().catch(() => {
      // The screen is locked already; the main process clears on next status read.
    });
  }, [user]);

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
