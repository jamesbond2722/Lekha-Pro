import React, { useEffect, useRef, useState } from 'react';
import { Lock, X, AlertCircle, UserCheck } from 'lucide-react';
import { authClient, type LoginProfile } from '../../services/authClient';
import { useOptionalAuth } from '../../context/AuthContext';
import { PasswordInput } from '../common/PasswordInput';
import { ModalShell } from '../common/ModalShell';

export interface PendingCompanyAuth {
  filePath: string;
  companyName: string;
  authMode?: 'company_credentials' | 'company_password' | 'user_account';
  passwordHint?: string | null;
  error?: string | null;
}

interface SwitchCompanyLoginModalProps {
  pending: PendingCompanyAuth | null;
  busy?: boolean;
  onSubmit: (username: string, password: string) => Promise<void>;
  onCancel: () => void;
}

/**
 * Re-authenticates the user before switching into another company file so
 * logging into one company never silently unlocks other companies on this PC.
 */
export const SwitchCompanyLoginModal: React.FC<SwitchCompanyLoginModalProps> = ({
  pending,
  busy = false,
  onSubmit,
  onCancel
}) => {
  const optionalAuth = useOptionalAuth();
  const [profiles, setProfiles] = useState<LoginProfile[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const userInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const isCompanyPasswordMode = pending?.authMode === 'company_password';
  const isCompanyCredsMode = pending?.authMode === 'company_credentials';

  useEffect(() => {
    if (!pending) return;
    setPassword('');
    setLocalError(null);
    if (isCompanyPasswordMode) {
      setUsername('');
      setProfiles([]);
      setTimeout(() => passwordInputRef.current?.focus(), 30);
      return;
    }
    if (isCompanyCredsMode) {
      setUsername('');
      setProfiles([]);
      setTimeout(() => userInputRef.current?.focus(), 30);
      return;
    }
    const defaultUser =
      optionalAuth?.user && !optionalAuth.user.isPlaceholder ? optionalAuth.user.username : '';
    setUsername(defaultUser);

    let active = true;
    authClient
      .listLoginProfiles()
      .then((list) => {
        if (!active) return;
        setProfiles(list);
        if (!defaultUser && list.length > 0) {
          setUsername(list[0].username);
          setTimeout(() => passwordInputRef.current?.focus(), 30);
        } else {
          setTimeout(() => (defaultUser ? passwordInputRef : userInputRef).current?.focus(), 30);
        }
      })
      .catch(() => {
        setTimeout(() => (defaultUser ? passwordInputRef : userInputRef).current?.focus(), 30);
      });

    return () => {
      active = false;
    };
  }, [pending?.filePath, isCompanyPasswordMode, isCompanyCredsMode]);

  if (!pending) return null;

  const shownError = localError || pending.error;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!isCompanyPasswordMode && !username.trim()) {
      setLocalError('Type or pick a username authorized for this company.');
      return;
    }
    if (!password) {
      setLocalError('Enter the password to open this company.');
      return;
    }
    void onSubmit(isCompanyPasswordMode ? '' : username.trim(), password);
  };

  return (
    <ModalShell
      isOpen={Boolean(pending)}
      onDismiss={onCancel}
      ariaLabel="Sign in to Open Company"
      maxWidthClass="max-w-md"
      panelClassName="border-2 border-accent"
      header={
        <div className="bg-app px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2 min-w-0">
            <Lock className="w-4 h-4 text-accent shrink-0" />
            <h2 className="text-xs font-bold uppercase tracking-wider font-mono text-fg truncate">
              Sign in to Open Company
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-fg-muted hover:text-fg p-1"
            title="Cancel (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
          <div className="p-3 rounded-lg bg-app border border-line">
            <div className="text-[11px] font-mono uppercase text-fg-muted">
              {isCompanyPasswordMode || isCompanyCredsMode ? 'Company Login Required' : 'Target Company'}
            </div>
            <div className="text-sm font-bold text-accent truncate mt-0.5">{pending.companyName}</div>
            <p className="text-[11px] text-fg-muted mt-1">
              {isCompanyPasswordMode
                ? 'This company is password-protected. Enter its company password to open these books.'
                : isCompanyCredsMode
                  ? `Sign in with the username and password set inside "${pending.companyName}".`
                  : 'Verify an authorized username and password for this company before switching.'}
            </p>
            {(isCompanyPasswordMode || isCompanyCredsMode) && pending.passwordHint && (
              <p className="text-[11px] text-fg-secondary mt-1">Hint: {pending.passwordHint}</p>
            )}
          </div>

          {!isCompanyPasswordMode && !isCompanyCredsMode && profiles.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono uppercase text-fg-muted flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-accent" />
                <span>Authorized Users</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {profiles.map((p) => {
                  const active = p.username.toLowerCase() === username.trim().toLowerCase();
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setUsername(p.username);
                        setLocalError(null);
                        setTimeout(() => passwordInputRef.current?.focus(), 20);
                      }}
                      className={`px-2 py-1 rounded border text-xs transition ${
                        active
                          ? 'bg-accent text-accent-fg border-accent font-bold'
                          : 'bg-app border-line text-fg hover:border-accent'
                      }`}
                    >
                      {p.displayName} <span className="opacity-75 font-mono">({p.role})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!isCompanyPasswordMode && (
            <label className="block text-xs text-fg-secondary">
              Username
              <input
                ref={userInputRef}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                placeholder="Enter username"
              />
            </label>
          )}

          <label className="block text-xs text-fg-secondary">
            {isCompanyPasswordMode ? 'Company Password' : 'Password'}
            <PasswordInput
              ref={passwordInputRef}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              wrapperClassName="mt-1"
              className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
              placeholder={isCompanyPasswordMode ? 'Enter company password' : 'Enter password'}
            />
          </label>

          {shownError && (
            <div role="alert" className="text-xs text-danger border border-danger bg-app rounded px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{shownError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 rounded border border-line bg-app text-xs text-fg hover:border-accent"
            >
              Cancel (Esc)
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded bg-accent text-accent-fg text-xs font-bold disabled:opacity-60"
            >
              {busy ? 'Verifying…' : `Open ${pending.companyName}`}
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
