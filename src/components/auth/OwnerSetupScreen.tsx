import React, { useState } from 'react';
import { Shield, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput } from '../common/PasswordInput';

/**
 * First run: the Owner chooses a password, then sees the one-time recovery key
 * and must confirm it was written down before the app opens.
 */
export const OwnerSetupScreen: React.FC = () => {
  const { setup, finishSetup, skipSetup, error, busy } = useAuth();
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (fullName.trim().length < 2) {
      setLocalError('Type the full name of the person who owns these books.');
      return;
    }
    if (username.trim().length < 3) {
      setLocalError('The username must be at least 3 characters long.');
      return;
    }
    if (password.length < 8) {
      setLocalError('The password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setLocalError('The two passwords do not match.');
      return;
    }
    try {
      const key = await setup({ fullName: fullName.trim(), username: username.trim(), password });
      setRecoveryKey(key);
    } catch {
      // The real message is shown from the shared error.
    }
  };

  return (
    <div className="h-screen w-screen bg-app text-fg flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-surface border border-line rounded-xl shadow-2xl">
        <div className="flex items-center space-x-2 px-6 py-4 border-b border-line">
          <Shield className="w-5 h-5 text-accent" />
          <div>
            <h1 className="text-base font-bold">Set up the Owner account</h1>
            <p className="text-xs text-fg-muted">
              This password protects the books on this computer. It is never sent anywhere.
            </p>
          </div>
        </div>

        {recoveryKey ? (
          <div className="p-6 space-y-4">
            <div className="flex items-start space-x-2 text-xs text-warning border border-warning rounded px-3 py-2">
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>
                Write this recovery key on paper now. It is shown only once and it is the only way
                to reset a forgotten password.
              </span>
            </div>
            <div className="bg-app border border-line rounded px-4 py-4 text-center">
              <div className="text-lg font-mono font-bold tracking-wider text-fg select-all">
                {recoveryKey}
              </div>
            </div>
            <label className="flex items-start space-x-2 text-xs text-fg-secondary">
              <input
                type="checkbox"
                checked={saved}
                onChange={(e) => setSaved(e.target.checked)}
                className="mt-0.5"
              />
              <span>I have written the recovery key down and kept it somewhere safe.</span>
            </label>
            <button
              type="button"
              disabled={!saved}
              onClick={finishSetup}
              className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60"
            >
              Start using LekhaPro
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-6 space-y-3">
            <label className="block text-xs text-fg-secondary">
              Full name
              <input
                autoFocus
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                placeholder="For example, Demo Owner"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Username for signing in
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                placeholder="For example, admin"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Password (at least 8 characters)
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                wrapperClassName="mt-1"
                className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
              />
            </label>
            <label className="block text-xs text-fg-secondary">
              Type the password again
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
              {busy ? 'Creating…' : 'Create the Owner account'}
            </button>
            <button
              type="button"
              onClick={() => void skipSetup()}
              className="w-full text-xs text-fg-muted hover:text-accent"
            >
              Skip for now — anyone who opens this computer can use the books
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
