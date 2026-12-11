import React, { useState } from 'react';
import { Lock, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../common/PasswordInput';

/** Shown when the Owner gave this person a temporary password. */
export const ChangePasswordScreen: React.FC = () => {
  const { changePassword, user, error, busy } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (password.length < 8) {
      setLocalError('The new password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setLocalError('The two passwords do not match.');
      return;
    }
    void changePassword(password);
  };

  return (
    <div className="h-screen w-screen bg-app text-fg flex items-center justify-center p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md bg-surface border border-line rounded-xl shadow-2xl p-6 space-y-3"
      >
        <div className="flex items-center space-x-2">
          <Lock className="w-5 h-5 text-accent" />
          <h1 className="text-base font-bold">Choose your password</h1>
        </div>
        <p className="text-xs text-fg-muted">
          {user?.displayName || 'You'} signed in with a temporary password. Choose your own before
          starting work.
        </p>
        <label className="block text-xs text-fg-secondary">
          New password (at least 8 characters)
          <PasswordInput
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            wrapperClassName="mt-1"
            className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
          />
        </label>
        <label className="block text-xs text-fg-secondary">
          Type it again
          <PasswordInput
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            wrapperClassName="mt-1"
            className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
          />
        </label>

        {(localError || error) && (
          <p role="alert" className="text-xs text-danger border border-danger rounded px-3 py-2 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{localError || error}</span>
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60"
        >
          {busy ? 'Saving…' : 'Save the password and continue'}
        </button>
      </form>
    </div>
  );
};
