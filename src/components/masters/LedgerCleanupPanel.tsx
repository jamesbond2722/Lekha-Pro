import React, { useState } from 'react';
import { AlertCircle, Broom, Tag, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { requireDbBridge } from '../../services/dbBridge';
import { appConfirm } from '../../utils/appDialog';

interface LedgerRename {
  id: string;
  from: string;
  to: string;
  alias: string;
}

interface Skipped {
  name: string;
  reason: string;
}

interface RenamePlan {
  renames: LedgerRename[];
  skipped: Skipped[];
}

interface UnusedLedger {
  id: string;
  name: string;
  groupName: string;
}

/**
 * Tidies a company created with an older, longer chart of accounts.
 * Both jobs show the exact list first; nothing changes without the second click.
 */
export const LedgerCleanupPanel: React.FC = () => {
  const { refreshData } = useApp();
  const [plan, setPlan] = useState<RenamePlan | null>(null);
  const [unused, setUnused] = useState<UnusedLedger[] | null>(null);
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await job();
    } catch (err: any) {
      setError(err?.message || 'The cleanup could not be done.');
    } finally {
      setBusy(false);
    }
  };

  const findNames = () =>
    run(async () => {
      const found = (await requireDbBridge().query('ledger:planRenames')) as RenamePlan;
      setPlan(found);
      setNotice(
        found.renames.length === 0
          ? 'No ledger name contains brackets. Nothing to clean.'
          : `${found.renames.length} ledger name(s) can be cleaned.`
      );
    });

  const applyNames = () =>
    run(async () => {
      if (!plan || plan.renames.length === 0) return;
      if (
        !(await appConfirm(
          `Rename ${plan.renames.length} ledger(s) and keep the short code in the Alias field?`,
          'Rename Ledgers'
        ))
      ) {
        return;
      }
      const result = (await requireDbBridge().query('ledger:applyRenames', {
        ids: plan.renames.map((rename) => rename.id)
      })) as { renamed: number; skipped: Skipped[] };
      setPlan(null);
      setNotice(
        `${result.renamed} ledger name(s) cleaned.` +
          (result.skipped.length > 0 ? ` ${result.skipped.length} were kept; see the list.` : '')
      );
      await refreshData();
    });

  const findUnused = () =>
    run(async () => {
      const found = (await requireDbBridge().query('ledger:planUnused')) as UnusedLedger[];
      setUnused(found);
      const all: Record<string, boolean> = {};
      for (const ledger of found) all[ledger.id] = true;
      setChosen(all);
      setNotice(
        found.length === 0
          ? 'Every ledger in this company is part of its chart or has been used.'
          : `${found.length} unused ledger(s) found. Untick anything you want to keep.`
      );
    });

  const selectedIds = unused ? unused.filter((ledger) => chosen[ledger.id]).map((l) => l.id) : [];

  const removeUnused = () =>
    run(async () => {
      if (selectedIds.length === 0) return;
      if (
        !(await appConfirm(
          `Remove ${selectedIds.length} ledger(s) that have no balance and no voucher? The change history keeps a record.`,
          'Remove Unused Ledgers'
        ))
      ) {
        return;
      }
      const result = (await requireDbBridge().query('ledger:removeUnused', {
        ids: selectedIds
      })) as { removed: number; skipped: Skipped[] };
      setUnused(null);
      setChosen({});
      setNotice(
        `${result.removed} unused ledger(s) removed.` +
          (result.skipped.length > 0 ? ` ${result.skipped.length} were kept; see the list.` : '')
      );
      await refreshData();
    });

  return (
    <div className="bg-app border border-line rounded-lg p-3 space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Broom className="w-4 h-4 text-accent" />
          <span className="font-bold text-fg">Tidy up the ledger list</span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => void findNames()}
            disabled={busy}
            className="h-8 px-3 rounded border border-line text-fg hover:border-accent disabled:opacity-60 flex items-center space-x-1"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Find bracketed names</span>
          </button>
          <button
            type="button"
            onClick={() => void findUnused()}
            disabled={busy}
            className="h-8 px-3 rounded border border-line text-fg hover:border-accent disabled:opacity-60 flex items-center space-x-1"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Find unused ledgers</span>
          </button>
        </div>
      </div>

      <p className="text-fg-muted">
        For a company made with an older chart: move the short code out of a name into the Alias
        field, and remove the ledgers that were never used. Balances are never changed.
      </p>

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

      {plan && plan.renames.length > 0 && (
        <div className="border border-line rounded p-2 space-y-2">
          <div className="font-bold text-fg-secondary">Names that can be cleaned</div>
          <div className="max-h-40 overflow-y-auto space-y-1">
            {plan.renames.map((rename) => (
              <div key={rename.id} className="flex items-center justify-between">
                <span className="text-fg-muted line-through">{rename.from}</span>
                <span className="text-fg">
                  {rename.to} <span className="text-fg-muted">({rename.alias})</span>
                </span>
              </div>
            ))}
          </div>
          {plan.skipped.map((skip) => (
            <div key={skip.name} className="text-warning">
              {skip.name} kept: {skip.reason}
            </div>
          ))}
          <button
            type="button"
            onClick={() => void applyNames()}
            disabled={busy}
            className="h-8 px-3 rounded bg-accent text-accent-fg font-bold disabled:opacity-60"
          >
            Rename these ledgers
          </button>
        </div>
      )}

      {unused && unused.length > 0 && (
        <div className="border border-line rounded p-2 space-y-2">
          <div className="font-bold text-fg-secondary">
            Unused ledgers ({selectedIds.length} of {unused.length} ticked)
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {unused.map((ledger) => (
              <label key={ledger.id} className="flex items-center justify-between">
                <span className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={Boolean(chosen[ledger.id])}
                    onChange={(e) =>
                      setChosen((current) => ({ ...current, [ledger.id]: e.target.checked }))
                    }
                  />
                  <span className="text-fg">{ledger.name}</span>
                </span>
                <span className="text-fg-muted">{ledger.groupName}</span>
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void removeUnused()}
            disabled={busy || selectedIds.length === 0}
            className="h-8 px-3 rounded bg-accent text-accent-fg font-bold disabled:opacity-60"
          >
            Remove {selectedIds.length} selected
          </button>
        </div>
      )}
    </div>
  );
};
