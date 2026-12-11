import React, { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { AccountGroup } from '../../types';
import type { UnmappedAccount } from '../../../electron/engine/statementMapping';
import { getLekhaDb } from '../../services/storage';
import { useApp } from '../../context/AppContext';
import { ModalShell } from '../common/ModalShell';

interface Props {
  isOpen: boolean;
  unmappedAccounts: UnmappedAccount[];
  onClose: () => void;
  onUpdated: () => void;
}

export const UnmappedAccountsModal: React.FC<Props> = ({
  isOpen,
  unmappedAccounts,
  onClose,
  onUpdated
}) => {
  const { groups, refreshData } = useApp();
  const [selectedGroups, setSelectedGroups] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const mappedGroups: AccountGroup[] = groups.filter(
    (g) => g.name.toLowerCase() !== 'suspense a/c' && Boolean(g.fsLineCode)
  );

  const handleAssignGroup = async (acc: UnmappedAccount) => {
    const targetGroupId = selectedGroups[acc.id];
    if (!targetGroupId) return;
    const db = getLekhaDb();
    if (!db) {
      setErrorMsg('Database connection is not active.');
      return;
    }

    setSavingId(acc.id);
    setErrorMsg(null);
    try {
      const targetGrp = mappedGroups.find((g) => g.id === targetGroupId);
      if (acc.type === 'group') {
        const res = await db.query('group:update', {
          id: acc.id,
          parent_group_id: targetGroupId,
          nature: targetGrp?.nature,
          fs_line_code: targetGrp?.fsLineCode
        });
        if (!res?.success) throw new Error(res?.error || 'Could not update group.');
      } else {
        const res = await db.query('ledger:update', {
          id: acc.id,
          group_id: targetGroupId,
          confirmWithVouchers: true
        });
        if (!res?.success) throw new Error(res?.error || 'Could not update ledger group.');
      }
      await refreshData();
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remap account.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      ariaLabel="Unmapped Accounts"
      maxWidthClass="max-w-3xl"
      panelClassName="border-2 border-accent"
      header={
        <div className="bg-app px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-warning" />
            <h2 className="text-sm font-bold uppercase tracking-wider">
              Unmapped Accounts ({unmappedAccounts.length})
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="text-fg-muted hover:text-fg p-1"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <div className="p-4 space-y-3">
          <p className="text-xs text-fg-muted">
            Assign each unmapped account or sub-group to a standard Balance Sheet or Profit &amp; Loss group so your statements balance cleanly.
          </p>

          {errorMsg && (
            <div className="p-2.5 rounded border border-danger bg-danger/10 text-danger text-xs">
              {errorMsg}
            </div>
          )}

          {unmappedAccounts.length === 0 ? (
            <div className="p-6 text-center text-xs text-success font-semibold">
              All accounts are properly mapped!
            </div>
          ) : (
            <div className="divide-y divide-line border border-line rounded-lg bg-app">
              {unmappedAccounts.map((acc) => (
                <div key={acc.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-fg truncate">
                      {acc.name}{' '}
                      <span className="ml-1 px-1.5 py-0.5 rounded bg-surface border border-line text-[10px] uppercase text-fg-muted">
                        {acc.type}
                      </span>
                    </div>
                    <div className="text-[11px] text-fg-muted truncate">{acc.reason}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Map ${acc.name}`}
                      value={selectedGroups[acc.id] || ''}
                      onChange={(e) => setSelectedGroups((prev) => ({ ...prev, [acc.id]: e.target.value }))}
                      className="rounded border border-line bg-surface px-2 py-1 text-xs text-fg max-w-[200px]"
                    >
                      <option value="">Choose Target Group...</option>
                      {mappedGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.nature})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedGroups[acc.id] || savingId === acc.id}
                      onClick={() => void handleAssignGroup(acc)}
                      className="px-2.5 py-1 rounded bg-accent text-accent-fg text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {savingId === acc.id ? 'Saving...' : 'Map'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
    </ModalShell>
  );
};
