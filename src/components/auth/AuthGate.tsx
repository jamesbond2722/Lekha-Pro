import React, { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { LoginScreen } from './LoginScreen';
import { OwnerSetupScreen } from './OwnerSetupScreen';
import { ChangePasswordScreen } from './ChangePasswordScreen';
import { ManageUsersModal } from './ManageUsersModal';
import { AlertCircle } from 'lucide-react';

/** Lock the screen after this much time without a click or a key press. */
const IDLE_LOCK_MS = 15 * 60 * 1000;

/**
 * Holds the app behind the sign-in screens. Nothing inside is mounted until a
 * person has signed in, so no company is opened behind the login window.
 */
export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { phase, user, lock, serviceError, refresh } = useAuth();
  const timer = useRef<number | undefined>(undefined);

  const bump = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => lock(), IDLE_LOCK_MS);
  }, [lock]);

  useEffect(() => {
    if (phase !== 'unlocked' || !user || user.isPlaceholder) return;
    bump();
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [phase, user, bump]);

  if (phase === 'loading') {
    return (
      <div className="h-screen w-screen bg-app text-fg flex items-center justify-center">
        <div className="text-sm text-fg-muted">Checking who is signed in…</div>
      </div>
    );
  }

  if (phase === 'setup') {
    return <OwnerSetupScreen />;
  }

  if (phase === 'mustChange') {
    return <ChangePasswordScreen />;
  }

  if (phase === 'locked') {
    if (serviceError && !user) {
      return (
        <div className="h-screen w-screen bg-app text-fg flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-surface border border-danger rounded-xl p-6 space-y-3">
            <div className="flex items-center space-x-2 text-danger">
              <AlertCircle className="w-5 h-5" />
              <h1 className="text-base font-bold">The sign-in check failed</h1>
            </div>
            <p className="text-xs text-fg-secondary">{serviceError}</p>
            <button
              type="button"
              onClick={() => void refresh()}
              className="h-9 px-4 rounded bg-accent text-accent-fg font-bold text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return <LoginScreen />;
  }

  return (
    <div
      className="h-screen w-screen"
      onPointerDown={bump}
      onPointerMove={bump}
      onKeyDownCapture={bump}
      onWheel={bump}
    >
      {children}
      <ManageUsersModal />
    </div>
  );
};
