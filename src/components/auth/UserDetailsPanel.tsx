import React, { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { getDbBridge } from '../../services/dbBridge';
import type { UserAccount, UserRole } from '../../services/authClient';
import { PasswordInput } from '../common/PasswordInput';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];

interface Props {
  user: UserAccount;
  onChanged: () => void;
}

/** Manages role, password reset, and active status for one user inside the open company. */
export const UserDetailsPanel: React.FC<Props> = ({ user, onChanged }) => {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const runAction = async (action: any, okMessage: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await getDbBridge()?.updateCompanyUser?.(action);
      if (!res?.success) throw new Error(res?.error || 'Update failed.');
      setNotice(okMessage);
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'Update failed.');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div>
        <h3 className="text-sm font-bold text-fg">{user.displayName}</h3>
        <p className="text-fg-muted font-mono">
          {user.username} · {user.role} · {user.isActive ? 'Active in this company' : 'Switched off'}
        </p>
      </div>

      {(error || notice) && (
        <div
          role={error ? 'alert' : 'status'}
          className={`rounded border px-3 py-2 flex items-start space-x-2 ${
            error ? 'border-danger text-danger' : 'border-success text-success'
          }`}
        >
          {error && <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{error || notice}</span>
        </div>
      )}

      <label className="block text-fg-secondary">
        Role in This Company
        <select
          value={user.role}
          onChange={(e) => void runAction({ type: 'role', userId: user.id, role: e.target.value as UserRole }, 'Role updated.')}
          className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
        >
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-end space-x-2">
        <label className="block text-fg-secondary flex-1">
          New password (min 4 characters)
          <PasswordInput
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            wrapperClassName="mt-1"
            className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
            placeholder="Enter new password"
          />
        </label>
        <button
          type="button"
          onClick={async () => {
            await runAction({ type: 'password', userId: user.id, newPassword }, 'Password updated.');
            setNewPassword('');
          }}
          className="h-8 px-3 rounded border border-line text-fg hover:border-accent"
        >
          Update
        </button>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-line">
        <button
          type="button"
          onClick={() => void runAction({ type: 'active', userId: user.id, isActive: !user.isActive }, user.isActive ? 'User switched off.' : 'User switched on.')}
          className="h-8 px-3 rounded border border-line text-fg hover:border-accent"
        >
          {user.isActive ? 'Switch User Off' : 'Switch User On'}
        </button>
        <button
          type="button"
          onClick={() => void runAction({ type: 'remove', userId: user.id }, 'User removed from company.')}
          className="h-8 px-3 rounded border border-danger text-danger hover:bg-app"
        >
          Remove User
        </button>
      </div>
    </div>
  );
};
