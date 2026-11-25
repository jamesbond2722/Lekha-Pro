import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { authClient, type CompanyAccess, type UserAccount, type UserRole } from '../../services/authClient';
import { getDbBridge } from '../../services/dbBridge';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];

interface Props {
  user: UserAccount;
  onChanged: () => void;
}

/**
 * One person: role, temporary password, switch on/off, and which companies
 * they may open. The main process re-checks every change.
 */
export const UserDetailsPanel: React.FC<Props> = ({ user, onChanged }) => {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [companies, setCompanies] = useState<Array<{ file: string; name: string }>>([]);
  const [access, setAccess] = useState<Record<string, UserRole>>({});
  const [savingAccess, setSavingAccess] = useState(false);

  const loadCompanies = useCallback(async () => {
    try {
      const db = getDbBridge();
      if (!db) return;
      const res = await db.listCompanies();
      if (!res?.success) {
        setError(res?.error || 'Could not read the company list.');
        return;
      }
      setCompanies(
        (res.companies || []).map((c: any) => ({
          file: c.filePath || c.id,
          name: c.name || c.fileName || 'Company'
        }))
      );
    } catch (err: any) {
      setError(err?.message || 'Could not read the company list.');
    }
  }, []);

  const loadAccess = useCallback(async () => {
    try {
      const rows = await authClient.getCompanyAccess(user.id);
      const map: Record<string, UserRole> = {};
      for (const row of rows) map[row.company_file] = row.role;
      setAccess(map);
    } catch (err: any) {
      setError(err?.message || 'Could not read this person’s company access.');
    }
  }, [user.id]);

  useEffect(() => {
    setError(null);
    setNotice(null);
    setTempPassword('');
    void loadCompanies();
    void loadAccess();
  }, [loadCompanies, loadAccess]);

  const changeRole = async (role: UserRole) => {
    setError(null);
    setNotice(null);
    try {
      await authClient.setRole(user.id, role);
      setNotice('Role changed.');
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'The role could not be changed.');
    }
  };

  const toggleActive = async () => {
    setError(null);
    setNotice(null);
    try {
      await authClient.setActive(user.id, !user.isActive);
      setNotice(user.isActive ? 'This account is now switched off.' : 'This account is now switched on.');
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'The account could not be changed.');
    }
  };

  const resetPassword = async () => {
    setError(null);
    setNotice(null);
    if (tempPassword.length < 8) {
      setError('The temporary password must be at least 8 characters long.');
      return;
    }
    try {
      await authClient.resetPassword(user.id, tempPassword);
      setTempPassword('');
      setNotice('Temporary password saved. They must choose a new one when they sign in.');
      onChanged();
    } catch (err: any) {
      setError(err?.message || 'The password could not be reset.');
    }
  };

  const saveAccess = async () => {
    setError(null);
    setNotice(null);
    setSavingAccess(true);
    try {
      const rows: CompanyAccess[] = Object.entries(access).map(([company_file, role]) => ({
        company_file,
        role
      }));
      await authClient.setCompanyAccess(user.id, rows);
      setNotice(
        rows.length === 0
          ? 'Every company can now be opened by this person.'
          : 'Company access saved.'
      );
    } catch (err: any) {
      setError(err?.message || 'Company access could not be saved.');
    } finally {
      setSavingAccess(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div>
        <h3 className="text-sm font-bold text-fg">{user.displayName}</h3>
        <p className="text-fg-muted font-mono">
          {user.username} · {user.isActive ? 'Active' : 'Switched off'}
          {user.mustChangePassword ? ' · must choose a new password' : ''}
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
        Role
        <select
          value={user.role}
          onChange={(e) => void changeRole(e.target.value as UserRole)}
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
          Temporary password (at least 8 characters)
          <input
            type="password"
            value={tempPassword}
            onChange={(e) => setTempPassword(e.target.value)}
            className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
            placeholder="They must change it at sign-in"
          />
        </label>
        <button
          type="button"
          onClick={() => void resetPassword()}
          className="h-8 px-3 rounded border border-line text-fg hover:border-accent"
        >
          Reset
        </button>
      </div>

      <button
        type="button"
        onClick={() => void toggleActive()}
        className="h-8 px-3 rounded border border-line text-fg hover:border-accent"
      >
        {user.isActive ? 'Switch this account off' : 'Switch this account back on'}
      </button>

      <div className="border-t border-line pt-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-fg-secondary">Companies this person may open</span>
          <button
            type="button"
            onClick={() => void saveAccess()}
            disabled={savingAccess}
            className="h-8 px-3 rounded bg-accent text-accent-fg font-bold disabled:opacity-60"
          >
            {savingAccess ? 'Saving…' : 'Save access'}
          </button>
        </div>
        <p className="text-fg-muted">
          Tick a company to allow it. Tick nothing to allow every company with the role above.
        </p>
        {companies.length === 0 && <p className="text-fg-muted">No company files found yet.</p>}
        {companies.map((company) => {
          const checked = Boolean(access[company.file]);
          return (
            <div key={company.file} className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => {
                  setAccess((current) => {
                    const next = { ...current };
                    if (e.target.checked) next[company.file] = user.role;
                    else delete next[company.file];
                    return next;
                  });
                }}
              />
              <span className="flex-1 text-fg truncate" title={company.file}>
                {company.name}
              </span>
              {checked && (
                <select
                  value={access[company.file]}
                  onChange={(e) =>
                    setAccess((current) => ({
                      ...current,
                      [company.file]: e.target.value as UserRole
                    }))
                  }
                  className="bg-app border border-line rounded px-1.5 py-1 text-fg"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
