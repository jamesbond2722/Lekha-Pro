import React, { useEffect, useState } from 'react';
import { FolderOpen, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { getDbBridge } from '../../services/dbBridge';
import { PasswordInput } from '../common/PasswordInput';

interface CompanySecurityBoxProps {
  filePath?: string;
}

export const CompanySecurityBox: React.FC<CompanySecurityBoxProps> = ({ filePath }) => {
  const [hasPassword, setHasPassword] = useState(false);
  const [hint, setHint] = useState('');
  const [editing, setEditing] = useState<'none' | 'set' | 'remove'>('none');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSecurity = async () => {
    const res = await getDbBridge()?.getCompanySecurity?.();
    if (res?.success) {
      setHasPassword(Boolean(res.hasPassword));
      setHint(res.passwordHint || '');
    }
  };

  useEffect(() => {
    void loadSecurity();
  }, [filePath]);

  const handleSaveSecurity = async () => {
    setStatusMsg(null);
    if (editing === 'set') {
      if (newPassword.length < 4) {
        setStatusMsg({ type: 'err', text: 'New password must be at least 4 characters.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        setStatusMsg({ type: 'err', text: 'New password and confirmation do not match.' });
        return;
      }
    }
    setBusy(true);
    const res = await getDbBridge()?.updateCompanySecurity?.({
      currentPassword: hasPassword ? currentPassword : undefined,
      newPassword: editing === 'remove' ? null : newPassword,
      hint: editing === 'remove' ? null : hint
    });
    setBusy(false);
    if (!res?.success) {
      setStatusMsg({ type: 'err', text: res?.error || 'Could not update company password.' });
      return;
    }
    setHasPassword(Boolean(res.hasPassword));
    setEditing('none');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setStatusMsg({
      type: 'ok',
      text: res.hasPassword ? 'Company password updated.' : 'Company password removed.'
    });
  };

  return (
    <div className="border-t border-line pt-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono font-bold text-accent uppercase flex items-center gap-1.5">
          {hasPassword ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          <span>Company File &amp; Password Protection</span>
        </span>
        {filePath && (
          <button
            type="button"
            onClick={() => void getDbBridge()?.showCompanyInFolder?.(filePath)}
            className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Show in Folder</span>
          </button>
        )}
      </div>

      {filePath && (
        <div className="font-mono text-[11px] text-fg-muted break-all bg-app px-2.5 py-1.5 rounded border border-line">
          {filePath}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 bg-app p-2.5 rounded-lg border border-line">
        <div className="flex items-center gap-2">
          <ShieldCheck className={`w-4 h-4 ${hasPassword ? 'text-accent' : 'text-fg-muted'}`} />
          <span className="font-medium text-fg">
            {hasPassword ? 'Password Protected on Open & Switch' : 'Open Access (No Company Password)'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(editing === 'set' ? 'none' : 'set');
              setStatusMsg(null);
            }}
            className="px-2.5 py-1 rounded bg-surface border border-line hover:border-accent text-accent font-semibold"
          >
            {hasPassword ? 'Change Password' : 'Set Password'}
          </button>
          {hasPassword && (
            <button
              type="button"
              onClick={() => {
                setEditing(editing === 'remove' ? 'none' : 'remove');
                setStatusMsg(null);
              }}
              className="px-2.5 py-1 rounded bg-surface border border-line hover:border-danger text-danger font-semibold"
            >
              Remove Lock
            </button>
          )}
        </div>
      </div>

      {editing !== 'none' && (
        <div className="p-3 rounded-lg bg-app border border-line space-y-2">
          {hasPassword && (
            <PasswordInput
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current company password"
              className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg"
            />
          )}
          {editing === 'set' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (4+ chars)"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg"
              />
              <PasswordInput
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                className="w-full bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg"
              />
              <input
                type="text"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder="Hint (optional)"
                className="bg-surface border border-line rounded px-2.5 py-1.5 text-xs text-fg"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing('none')} className="px-2.5 py-1 rounded border border-line">
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveSecurity()}
              className="px-3 py-1 rounded bg-accent text-accent-fg font-semibold disabled:opacity-50"
            >
              {busy ? 'Saving…' : editing === 'remove' ? 'Confirm Remove Lock' : 'Save Password'}
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className={`text-xs font-medium ${statusMsg.type === 'ok' ? 'text-success' : 'text-danger'}`}>
          {statusMsg.text}
        </div>
      )}
    </div>
  );
};
