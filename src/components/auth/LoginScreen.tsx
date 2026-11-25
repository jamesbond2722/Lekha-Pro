import React, { useState } from 'react';
import { Shield, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/** The sign-in window shown on every start once an Owner password exists. */
export const LoginScreen: React.FC = () => {
  const { login, recover, error, notice, busy } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'recover'>('login');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const submitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!username.trim()) {
      setLocalError('Type your username.');
      return;
    }
    if (!password) {
      setLocalError('Type your password.');
      return;
    }
    void login(username.trim(), password);
  };

  const submitRecovery = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!username.trim() || !recoveryKey.trim()) {
      setLocalError('Type your username and the recovery key you wrote down.');
      return;
    }
    if (newPassword.length < 8) {
      setLocalError('The new password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('The two new passwords do not match.');
      return;
    }
    void recover(username.trim(), recoveryKey.trim(), newPassword);
  };

  const shownError = localError || error;

  return (
    <div className="h-screen w-screen bg-app text-fg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface border border-line rounded-xl shadow-2xl">
        <div className="flex items-center space-x-2 px-6 py-4 border-b border-line">
          <Shield className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-base font-bold">LekhaPro</h1>
            <p className="text-xs text-fg-muted">
              {mode === 'login' ? 'Sign in to open your books' : 'Reset a forgotten password'}
            </p>
          </div>
        </div>

        {mode === 'login' ? (
          <form onSubmit={submitLogin} className="p-6 space-y-4">
            <label className="block text-xs text-fg-secondary">
              Username
              <input
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                placeholder="Your username"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                placeholder="Your password"
              />
            </label>

            {notice && (
              <p role="status" className="text-xs text-success border border-success rounded px-3 py-2">
                {notice}
              </p>
            )}
            {shownError && (
              <p role="alert" className="text-xs text-danger border border-danger rounded px-3 py-2 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{shownError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60"
            >
              {busy ? 'Checking…' : 'Sign in'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('recover');
                setLocalError(null);
              }}
              className="w-full text-xs text-fg-muted hover:text-accent flex items-center justify-center space-x-1"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Forgot your password? Use the recovery key</span>
            </button>
          </form>
        ) : (
          <form onSubmit={submitRecovery} className="p-6 space-y-3">
            <p className="text-xs text-fg-muted">
              The recovery key was shown once when the Owner account was created. It resets the
              Owner password only.
            </p>
            <label className="block text-xs text-fg-secondary">
              Username
              <input
                autoFocus
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Recovery key
              <input
                value={recoveryKey}
                onChange={(e) => setRecoveryKey(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm font-mono text-fg"
                placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              New password (at least 8 characters)
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Type the new password again
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
              />
            </label>

            {notice && (
              <p role="status" className="text-xs text-success border border-success rounded px-3 py-2">
                {notice}
              </p>
            )}
            {shownError && (
              <p role="alert" className="text-xs text-danger border border-danger rounded px-3 py-2 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{shownError}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Set the new password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setLocalError(null);
              }}
              className="w-full text-xs text-fg-muted hover:text-accent"
            >
              Back to sign in
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
