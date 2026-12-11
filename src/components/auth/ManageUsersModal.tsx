import React, { useCallback, useEffect, useState } from 'react';
import { Users, X, Plus, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDbBridge } from '../../services/dbBridge';
import type { UserAccount, UserRole } from '../../services/authClient';
import { UserDetailsPanel } from './UserDetailsPanel';
import { PasswordInput } from '../common/PasswordInput';
import { ModalShell } from '../common/ModalShell';

const ROLES: UserRole[] = ['Owner', 'Accountant', 'Auditor', 'DataEntry'];

/**
 * Pure per-company user manager: accounts created here belong exclusively
 * inside the currently open .lekha company file, never system-wide.
 */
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
  const [role, setRole] = useState<UserRole>('Owner');
  const [tempPassword, setTempPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const db = getDbBridge();
      const res = await db?.listCompanyUsers?.();
      if (!res?.success) throw new Error(res?.error || 'Could not read users for this company.');
      const list = (res.data || []) as UserAccount[];
      setUsers(list);
      setSelectedId((current) => current || list[0]?.id || null);
      if (list.length === 0) {
        setRole('Owner');
        setShowAdd(true);
      } else {
        setRole('DataEntry');
      }
    } catch (err: any) {
      setError(err?.message || 'Open a company first to manage its login credentials.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isManageUsersOpen) return;
    setNotice(null);
    void load();
  }, [isManageUsersOpen, load]);

  if (!isManageUsersOpen) return null;

  if (signedIn?.role !== 'Owner') {
    return (
      <ModalShell
        isOpen={isManageUsersOpen}
        onDismiss={closeManageUsers}
        ariaLabel="Owner Permission Required"
        maxWidthClass="max-w-sm"
        panelClassName="border-danger"
      >
        <div className="p-5 text-xs text-danger">
          Only this company&apos;s Owner can manage company logins.
          <button type="button" onClick={closeManageUsers} className="ml-2 underline">
            Close
          </button>
        </div>
      </ModalShell>
    );
  }

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const db = getDbBridge();
      const res = await db?.addCompanyUser?.({
        fullName: fullName.trim() || username.trim(),
        username: username.trim(),
        role: users.length === 0 ? 'Owner' : role,
        password: tempPassword
      });
      if (!res?.success) throw new Error(res?.error || 'The user could not be added.');
      const created = res.data as UserAccount;
      setFullName('');
      setUsername('');
      setTempPassword('');
      setRole('DataEntry');
      setShowAdd(false);
      setNotice(`Added "${created.username}" (${created.role}) to this company file.`);
      window.dispatchEvent(new CustomEvent('lekhapro_refresh_session'));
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
    <ModalShell
      isOpen={isManageUsersOpen}
      onDismiss={closeManageUsers}
      ariaLabel="Company Login Credentials & Users"
      maxWidthClass="max-w-3xl"
      bodyClassName="flex-1 min-h-0 flex flex-col overflow-hidden"
      header={
        <div className="bg-app px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Users className="w-5 h-5 text-accent" />
            <div>
              <h2 className="text-sm font-bold">Company Login Credentials &amp; Users</h2>
              <p className="text-[11px] text-fg-muted">
                Saved strictly inside this open company file — separate from all other companies.
              </p>
            </div>
          </div>
          <button type="button" onClick={closeManageUsers} className="text-fg-muted hover:text-fg">
            <X className="w-5 h-5" />
          </button>
        </div>
      }
    >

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
            {loading && <p className="text-xs text-fg-muted">Reading company users…</p>}
            {!loading && users.length === 0 && (
              <div className="p-2.5 rounded border border-line bg-app text-xs text-fg-secondary">
                This company currently has Open Access. Add an Owner username &amp; password below to lock it.
              </div>
            )}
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
              <span>{users.length === 0 ? 'Set Company Owner Login' : 'Add User to This Company'}</span>
            </button>

            {showAdd && (
              <form onSubmit={addUser} className="space-y-2 border border-line rounded p-3">
                <label className="block text-xs text-fg-secondary">
                  Full name
                  <input
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Demo Owner"
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <label className="block text-xs text-fg-secondary">
                  Company Username *
                  <input
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. admin"
                    className="mt-1 w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <label className="block text-xs text-fg-secondary">
                  Role
                  <select
                    value={users.length === 0 ? 'Owner' : role}
                    disabled={users.length === 0}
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
                  Password (min 4 characters) *
                  <PasswordInput
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    wrapperClassName="mt-1"
                    className="w-full bg-app border border-line rounded px-2 py-1.5 text-fg"
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full h-8 rounded bg-accent text-accent-fg font-bold text-xs disabled:opacity-60"
                >
                  {saving ? 'Saving…' : 'Save Login to This Company'}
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
              <p className="text-xs text-fg-muted">Select a company user on the left to update role or password.</p>
            )}
          </div>
        </div>
    </ModalShell>
  );
};
