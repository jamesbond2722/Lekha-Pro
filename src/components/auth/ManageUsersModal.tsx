import React, { useCallback, useEffect, useState } from 'react';
import { Users, X, Plus, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authClient, type UserAccount, type UserRole } from '../../services/authClient';
import { UserDetailsPanel } from './UserDetailsPanel';
import { useShortcut } from '../../shortcuts/useShortcut';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];

/** Owner-only screen: add people, set their role, reset a password, switch off. */
export const ManageUsersModal: React.FC = () => {
  const { isManageUsersOpen, closeManageUsers, user: signedIn } = useAuth();
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState<UserRole>('DataEntry');
  const [tempPassword, setTempPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await authClient.listUsers();
      setUsers(list);
      setSelectedId((current) => current || list[0]?.id || null);
    } catch (err: any) {
      setError(err?.message || 'The user list could not be read.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isManageUsersOpen) return;
    setNotice(null);
    void load();
  }, [isManageUsersOpen, load]);

  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isManageUsersOpen && !showAdd,
    handlers: { dialog_dismiss: () => closeManageUsers() }
  });

  if (!isManageUsersOpen) return null;

  // Cosmetic only: the main process refuses user management to everyone else.
  if (signedIn?.role !== 'Owner') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
        <div className="bg-surface border border-danger rounded-xl p-5 max-w-sm text-xs text-danger">
          Only the Owner can manage users.
          <button type="button" onClick={closeManageUsers} className="ml-2 underline">
            Close
          </button>
        </div>
      </div>
    );
  }

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const created = await authClient.addUser({
        fullName: fullName.trim(),
        username: username.trim(),
        role,
        password: tempPassword
      });
      setFullName('');
      setUsername('');
      setTempPassword('');
      setRole('DataEntry');
      setShowAdd(false);
      setNotice(`${created.displayName} added. They must choose a new password at sign-in.`);
      await load();
      setSelectedId(created.id);
    } catch (err: any) {
      setError(err?.message || 'The user could not be added.');
    } finally {
      setSaving(false);
    }
  };

  const selected = users.find((u) => u.id === selectedId) || null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-root="true">
      <div className="bg-surface border border-line rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col text-fg">
        <div className="bg-app px-4 py-3 border-b border-line flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold">People who can use these books</h2>
          </div>
          <button type="button" onClick={closeManageUsers} className="text-fg-muted hover:text-fg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {(error || notice) && (
          <div
            role={error ? 'alert' : 'status'}
            className={`mx-4 mt-3 rounded border px-3 py-2 text-xs flex items-start space-x-2 ${
              error ? 'border-danger text-danger' : 'border-success text-success'
            }`}
          >
            {error && <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{error || notice}</span>
          </div>
        )}

        <div className="flex-1 overflow-hidden flex">
          <div className="w-1/2 border-r border-line p-4 overflow-y-auto space-y-2">
            {loading && <p className="text-xs text-fg-muted">Reading the user list…</p>}
            {!loading &&
              users.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => setSelectedId(person.id)}
                  className={`w-full text-left rounded border px-3 py-2 ${
                    person.id === selectedId
                      ? 'border-accent bg-app'
                      : 'border-line hover:border-accent'
                  }`}
                >
                  <div className="text-sm font-bold text-fg">{person.displayName}</div>
                  <div className="text-xs text-fg-muted font-mono">
                    {person.username} · {person.role}
                    {!person.isActive ? ' · switched off' : ''}
                  </div>
                </button>
              ))}

            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm flex items-center justify-center space-x-1"
            >
              <Plus className="w-4 h-4" />
              <span>Add a person</span>
            </button>

            {showAdd && (
              <form onSubmit={addUser} className="space-y-2 border border-line rounded p-3">
                <label className="block text-xs text-fg-secondary">
                  Full name
                  <input
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <label className="block text-xs text-fg-secondary">
                  Username
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <label className="block text-xs text-fg-secondary">
                  Role
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-fg-secondary">
                  Temporary password (at least 8 characters)
                  <input
                    type="password"
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-8 rounded bg-accent text-accent-fg font-bold text-xs disabled:opacity-60"
                >
                  {saving ? 'Adding…' : 'Add this person'}
                </button>
              </form>
            )}
          </div>

          <div className="w-1/2 p-4 overflow-y-auto">
            {selected ? (
              <UserDetailsPanel
                key={selected.id}
                user={selected}
                onChanged={() => void load()}
              />
            ) : (
              <p className="text-xs text-fg-muted">Choose a person on the left.</p>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-t border-line text-xs text-fg-muted">
          Nobody is ever deleted, so old vouchers keep the right name. Switch an account off
          instead.
        </div>
      </div>
    </div>
  );
};
