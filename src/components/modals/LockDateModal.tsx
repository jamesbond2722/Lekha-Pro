import React, { useState, useEffect } from 'react';
import { 
  fetchLockSettings, 
  saveBooksLockDate, 
  fetchLockOverrideLogs,
  LockSettings, 
  LockOverrideLog 
} from '../../services/lockDateService';
import { Lock, ShieldAlert, KeyRound, Check, X, History } from 'lucide-react';
import { PasswordInput } from '../common/PasswordInput';
import { VoucherTypeLocksPanel } from './VoucherTypeLocksPanel';
import { useTranslation } from '../../i18n/LanguageContext';
import { ModalShell } from '../common/ModalShell';

interface LockDateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LockDateModal: React.FC<LockDateModalProps> = ({ isOpen, onClose }) => {
  const { tr } = useTranslation();
  const [settings, setSettings] = useState<LockSettings | null>(null);
  const [lockedTill, setLockedTill] = useState<string>('');
  const [overridePassword, setOverridePassword] = useState<string>('');
  const [logs, setLogs] = useState<LockOverrideLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const data = await fetchLockSettings();
      setSettings(data);
      setLockedTill(data.books_locked_till || '');
      const ovrLogs = await fetchLockOverrideLogs();
      setLogs(ovrLogs);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
      setMessage(null);
      setOverridePassword('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await saveBooksLockDate({
        lockedTill: lockedTill.trim() ? lockedTill : null,
        overridePassword: overridePassword.trim() ? overridePassword : undefined
      });
      setMessage('Period lock settings saved successfully.');
      await loadData();
    } catch (err: any) {
      setMessage(`Failed to save: ${err.message || String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleClearLock = async () => {
    setSaving(true);
    try {
      await saveBooksLockDate({ lockedTill: null });
      setLockedTill('');
      setMessage('Period lock removed.');
      await loadData();
    } catch (err: any) {
      setMessage(`Failed to clear lock: ${err.message || String(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const isDirty = Boolean(
    overridePassword.trim() || (settings && lockedTill !== (settings.books_locked_till || ''))
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      isDirty={isDirty}
      enterAsTab
      ariaLabel={tr('Period Lock Dates & Security')}
      maxWidthClass="max-w-xl"
      panelClassName="border-2 border-accent font-mono"
      header={
        <div className="px-5 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Lock className="w-5 h-5 text-accent" />
            <h2 className="text-sm font-bold uppercase tracking-wider">
              {tr('Period Lock Dates & Security')}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      {/* Form Body */}
      <form onSubmit={handleSave} className="p-6 space-y-5">
          {message && (
            <div className="p-3 rounded bg-app border border-accent text-accent text-xs">
              {message}
            </div>
          )}

          <div className="space-y-4 bg-app border border-line p-4 rounded-lg">
            <div className="flex items-start space-x-3">
              <ShieldAlert className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-fg uppercase tracking-wider">{tr('Books Locked Till Date')}</h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  {tr('Vouchers dated on or before this cutoff date cannot be created, edited, or cancelled in the database.')}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {tr('Lock Books Up To Date:')}
              </label>
              <input
                type="date"
                value={lockedTill}
                onChange={(e) => setLockedTill(e.target.value)}
                className="w-full bg-surface border border-line focus:border-accent rounded px-3 py-2 text-xs text-fg focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1 flex items-center space-x-1">
                <KeyRound className="w-3.5 h-3.5 text-accent" />
                <span>{tr('Override Password (Optional):')}</span>
              </label>
              <PasswordInput
                placeholder={settings?.hasPassword ? '••••••••' : tr('Leave blank for no password protection')}
                value={overridePassword}
                onChange={(e) => setOverridePassword(e.target.value)}
                className="w-full bg-surface border border-line focus:border-accent rounded px-3 py-2 text-xs text-fg focus:outline-none"
              />
              <p className="text-xs text-fg-muted mt-1">
                {tr('If configured, altering or posting a locked voucher requires this password. All overrides are audited.')}
              </p>
            </div>
          </div>

          <VoucherTypeLocksPanel
            voucherTypeLocks={settings?.voucherTypeLocks || []}
            onUpdated={async (msg) => {
              setMessage(msg);
              await loadData();
            }}
          />

          {/* Recent Overrides Audit Section */}
          {logs.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-fg-muted">
                <History className="w-3.5 h-3.5 text-accent" />
                <span>{tr('Recent Lock Overrides')} ({logs.length})</span>
              </div>
              <div className="max-h-32 overflow-y-auto border border-line rounded bg-app text-xs">
                <table className="w-full text-left">
                  <thead className="bg-surface text-fg-muted sticky top-0 z-10">
                    <tr>
                      <th className="p-1.5">{tr('Date')}</th>
                      <th className="p-1.5">{tr('Voucher Date')}</th>
                      <th className="p-1.5">{tr('User')}</th>
                      <th className="p-1.5">{tr('Reason')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-1.5 text-fg-muted">{log.created_at.slice(0, 10)}</td>
                        <td className="p-1.5 text-accent">{log.voucher_date}</td>
                        <td className="p-1.5 text-fg-muted">{log.user_id}</td>
                        <td className="p-1.5 text-fg-muted">{log.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-between items-center pt-2 border-t border-line">
            {settings?.books_locked_till ? (
              <button
                type="button"
                onClick={handleClearLock}
                disabled={saving}
                className="px-3 py-1.5 rounded bg-app hover:bg-danger text-danger text-xs font-bold"
              >
                {tr('Clear Lock')}
              </button>
            ) : <div />}

            <div className="flex space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded bg-surface hover:bg-surface text-fg-muted text-xs font-semibold"
              >
                {tr('Cancel (Esc)')}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded bg-surface hover:bg-surface text-fg text-xs font-bold flex items-center space-x-1"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? tr('Saving...') : tr('Save Lock Settings')}</span>
              </button>
            </div>
          </div>
        </form>
    </ModalShell>
  );
};
