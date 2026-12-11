import React, { useState } from 'react';
import { PasswordInput } from '../common/PasswordInput';

interface LoginRecoveryFormProps {
  username: string;
  onChangeUsername: (val: string) => void;
  busy: boolean;
  notice: string | null;
  serverError: string | null;
  onRecover: (username: string, recoveryKey: string, newPassword: string) => Promise<void>;
  onBack: () => void;
}

export const LoginRecoveryForm: React.FC<LoginRecoveryFormProps> = ({
  username,
  onChangeUsername,
  busy,
  notice,
  serverError,
  onRecover,
  onBack
}) => {
  const [recoveryKey, setRecoveryKey] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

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
    void onRecover(username.trim(), recoveryKey.trim(), newPassword);
  };

  const shownError = localError || serverError;

  return (
    <form onSubmit={submitRecovery} className="space-y-3">
      <p className="text-xs text-fg-muted">
        The recovery key was shown once when the Owner account was created. It resets the Owner password only.
      </p>
      <label className="block text-xs text-fg-secondary">
        Username
        <input
          autoFocus
          value={username}
          onChange={(e) => onChangeUsername(e.target.value)}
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
        <PasswordInput
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          wrapperClassName="mt-1"
          className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
        />
      </label>
      <label className="block text-xs text-fg-secondary">
        Type the new password again
        <PasswordInput
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          wrapperClassName="mt-1"
          className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
        />
      </label>
      {notice && <p role="status" className="text-xs text-success border border-success rounded px-3 py-2">{notice}</p>}
      {shownError && <p role="alert" className="text-xs text-danger border border-danger rounded px-3 py-2">{shownError}</p>}
      <button type="submit" disabled={busy} className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60">
        {busy ? 'Saving…' : 'Set the new password'}
      </button>
      <button type="button" onClick={onBack} className="w-full text-xs text-fg-muted hover:text-accent">
        Back to sign in
      </button>
    </form>
  );
};
