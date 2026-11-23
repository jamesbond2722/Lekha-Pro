import React, { useState, useEffect } from 'react';
import { 
  fetchLockSettings, 
  saveBooksLockDate, 
  saveVoucherTypeLock, 
  fetchLockOverrideLogs,
  LockSettings, 
  LockOverrideLog 
} from '../../services/lockDateService';
import { Lock, ShieldAlert, KeyRound, Calendar, Check, X, History } from 'lucide-react';

interface LockDateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LockDateModal: React.FC<LockDateModalProps> = ({ isOpen, onClose }) => {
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

  return (
    <div data-modal-root="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100 font-mono text-white">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-5 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Lock className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Period Lock Dates & Security
            </h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-5">
          {message && (
            <div className="p-3 rounded bg-blue-950/60 border border-blue-500/40 text-blue-300 text-xs">
              {message}
            </div>
          )}

          <div className="space-y-4 bg-[#0A1828] border border-[#1C3E60] p-4 rounded-lg">
            <div className="flex items-start space-x-3">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Books Locked Till Date</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Vouchers dated on or before this cutoff date cannot be created, edited, or cancelled in the database.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Lock Books Up To Date:
              </label>
              <input
                type="date"
                value={lockedTill}
                onChange={(e) => setLockedTill(e.target.value)}
                className="w-full bg-[#10243C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center space-x-1">
                <KeyRound className="w-3.5 h-3.5 text-[#F7B500]" />
                <span>Override Password (Optional):</span>
              </label>
              <input
                type="password"
                placeholder={settings?.hasPassword ? '•••••••• (Password is currently set)' : 'Leave blank for no password protection'}
                value={overridePassword}
                onChange={(e) => setOverridePassword(e.target.value)}
                className="w-full bg-[#10243C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-xs text-white focus:outline-none"
              />
              <p className="text-xs text-slate-400 mt-1">
                If configured, altering or posting a locked voucher requires this password. All overrides are audited.
              </p>
            </div>
          </div>

          {/* Recent Overrides Audit Section */}
          {logs.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-300">
                <History className="w-3.5 h-3.5 text-[#F7B500]" />
                <span>Recent Lock Overrides ({logs.length})</span>
              </div>
              <div className="max-h-32 overflow-y-auto border border-[#1C3E60] rounded bg-[#0A1828] text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#10243C] text-slate-400 sticky top-0">
                    <tr>
                      <th className="p-1.5">Date</th>
                      <th className="p-1.5">Voucher Date</th>
                      <th className="p-1.5">User</th>
                      <th className="p-1.5">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1C3E60]">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="p-1.5 text-slate-400">{log.created_at.slice(0, 10)}</td>
                        <td className="p-1.5 text-amber-300">{log.voucher_date}</td>
                        <td className="p-1.5 text-slate-300">{log.user_id}</td>
                        <td className="p-1.5 text-slate-300">{log.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex justify-between items-center pt-2 border-t border-[#1C3E60]">
            {settings?.books_locked_till ? (
              <button
                type="button"
                onClick={handleClearLock}
                disabled={saving}
                className="px-3 py-1.5 rounded bg-rose-900/60 hover:bg-rose-800 text-rose-200 text-xs font-bold"
              >
                Clear Lock
              </button>
            ) : <div />}

            <div className="flex space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
              >
                Cancel (Esc)
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Lock Settings'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
