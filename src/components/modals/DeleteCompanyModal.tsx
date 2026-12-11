import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X, Lock, ListMinus } from 'lucide-react';
import { PasswordInput } from '../common/PasswordInput';
import { ModalShell } from '../common/ModalShell';

export type DeleteMode = 'remove_recent' | 'trash' | 'permanent';

export interface DeleteCompanyTarget {
  name: string;
  filePath: string;
  hasPassword?: boolean;
  isOpenNow?: boolean;
  exists?: boolean;
}

interface DeleteCompanyModalProps {
  target: DeleteCompanyTarget | null;
  onConfirm: (mode: DeleteMode, password?: string) => Promise<{ success: boolean; error?: string }>;
  onCancel: () => void;
}

export const DeleteCompanyModal: React.FC<DeleteCompanyModalProps> = ({
  target,
  onConfirm,
  onCancel
}) => {
  const [mode, setMode] = useState<DeleteMode>('trash');
  const [password, setPassword] = useState('');
  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setMode(target.exists === false ? 'remove_recent' : 'trash');
    setPassword('');
    setConfirmName('');
    setError(null);
  }, [target?.filePath]);

  if (!target) return null;

  const needsPassword = mode !== 'remove_recent' && Boolean(target.hasPassword);
  const needsNameConfirm = mode === 'permanent';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsPassword && !password) {
      setError('Enter the company password to delete this locked file.');
      return;
    }
    if (needsNameConfirm && confirmName.trim() !== target.name.trim()) {
      setError(`Type "${target.name}" exactly to confirm permanent deletion.`);
      return;
    }
    setBusy(true);
    const res = await onConfirm(mode, needsPassword ? password : undefined);
    setBusy(false);
    if (!res.success) {
      setError(res.error || 'Could not delete this company.');
    }
  };

  return (
    <ModalShell
      isOpen={Boolean(target)}
      priority="critical"
      role="alertdialog"
      onDismiss={onCancel}
      ariaLabel="Delete or Remove Company"
      maxWidthClass="max-w-md"
      panelClassName="border-danger"
      header={
        <div className="bg-app px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-danger">
            <Trash2 className="w-4 h-4" />
            <h2 className="text-sm font-bold">Delete or Remove Company</h2>
          </div>
          <button type="button" onClick={onCancel} className="text-fg-muted hover:text-fg p-1" aria-label="Close delete dialog">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-app border border-line space-y-1">
            <div className="font-bold text-sm text-fg truncate">{target.name}</div>
            <div className="font-mono text-[11px] text-fg-muted break-all">{target.filePath}</div>
            {target.isOpenNow && (
              <div className="text-warning font-semibold pt-1 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Currently open — it will be closed before removal.</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {target.exists !== false && (
              <>
                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${mode === 'trash' ? 'border-accent bg-surface-subtle' : 'border-line bg-app'}`}>
                  <input type="radio" name="delMode" checked={mode === 'trash'} onChange={() => setMode('trash')} className="mt-0.5" />
                  <div>
                    <div className="font-semibold text-fg">Move File to Recycle Bin (Recommended)</div>
                    <div className="text-fg-muted mt-0.5">Removes it from LekhaPro and sends the `.lekha` file to Windows Recycle Bin so you can restore it if needed.</div>
                  </div>
                </label>

                <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${mode === 'permanent' ? 'border-danger bg-surface-subtle' : 'border-line bg-app'}`}>
                  <input type="radio" name="delMode" checked={mode === 'permanent'} onChange={() => setMode('permanent')} className="mt-0.5" />
                  <div>
                    <div className="font-semibold text-danger">Delete File Permanently from Disk</div>
                    <div className="text-fg-muted mt-0.5">Immediately erases the `.lekha` file from your computer. This cannot be undone.</div>
                  </div>
                </label>
              </>
            )}

            <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${mode === 'remove_recent' ? 'border-accent bg-surface-subtle' : 'border-line bg-app'}`}>
              <input type="radio" name="delMode" checked={mode === 'remove_recent'} onChange={() => setMode('remove_recent')} className="mt-0.5" />
              <div className="flex items-start gap-1.5">
                <ListMinus className="w-3.5 h-3.5 text-fg-muted mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-fg">Remove from Recent List Only</div>
                  <div className="text-fg-muted mt-0.5">Hides it from recent entries while leaving the `.lekha` file safe on your drive.</div>
                </div>
              </div>
            </label>
          </div>

          {needsPassword && (
            <div className="space-y-1">
              <label className="font-semibold text-fg flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-accent" />
                <span>Enter Company Password *</span>
              </label>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                placeholder="Company password"
                className="w-full bg-app border border-line rounded-lg px-3 py-1.5 text-xs text-fg focus:outline-none focus:border-accent"
              />
            </div>
          )}

          {needsNameConfirm && (
            <div className="space-y-1">
              <label className="font-semibold text-fg block">
                Type <span className="font-mono text-danger">{target.name}</span> to permanently erase:
              </label>
              <input
                type="text"
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                placeholder={target.name}
                className="w-full bg-app border border-line rounded-lg px-3 py-1.5 text-fg focus:outline-none focus:border-danger"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="p-2.5 rounded-lg border border-danger text-danger bg-app font-medium">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button type="button" onClick={onCancel} className="px-4 py-1.5 rounded-lg border border-line text-fg hover:bg-app">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-danger text-accent-fg font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Deleting…' : mode === 'remove_recent' ? 'Remove from List' : mode === 'trash' ? 'Move to Recycle Bin' : 'Delete Permanently'}
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
