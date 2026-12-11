import React, { useMemo, useState } from 'react';
import { FolderInput, X, AlertCircle, Check } from 'lucide-react';
import type { GroupSummaryNode } from '../../shared/groupSummaryRows';
import { useApp } from '../../context/AppContext';
import { useTranslation } from '../../i18n/LanguageContext';
import { getLekhaDb } from '../../services/storage';
import { SearchableSelect } from '../common/SearchableSelect';
import { ModalShell } from '../common/ModalShell';
import {
  PRIMARY_PARENT_SENTINEL,
  buildHierarchicalGroupOptions
} from '../../shared/groupOptionHierarchy';

interface MoveGroupParentModalProps {
  group: GroupSummaryNode;
  onClose: () => void;
  onMoved: () => void;
}

export const MoveGroupParentModal: React.FC<MoveGroupParentModalProps> = ({ group, onClose, onMoved }) => {
  const { groups, refreshData } = useApp();
  const { tr, tm } = useTranslation();
  const [targetParentId, setTargetParentId] = useState<string>(
    group.parentGroupId ? group.parentGroupId : PRIMARY_PARENT_SENTINEL
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(
    () =>
      buildHierarchicalGroupOptions({
        groups,
        tm,
        tr,
        excludeSubtreeOfId: group.id,
        includePrimaryOption: true
      }),
    [groups, tm, tr, group.id]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const db = getLekhaDb();
      if (!db?.query) throw new Error('Database not connected.');
      const nextParentId = targetParentId === PRIMARY_PARENT_SENTINEL ? null : targetParentId;
      await db.query('group:update', {
        id: group.id,
        parent_group_id: nextParentId
      });
      await refreshData();
      onMoved();
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      isOpen={true}
      onDismiss={onClose}
      ariaLabel={`${tr('Move Parent Group')}: ${group.name}`}
      maxWidthClass="max-w-md"
      panelClassName="border-2 border-accent text-xs"
      header={
        <div className="px-4 py-3 bg-app flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold uppercase font-mono text-fg">
            <FolderInput className="w-4 h-4 text-accent" />
            <span>{tr('Move Parent Group')}: {group.name}</span>
          </div>
          <button type="button" onClick={onClose} className="text-fg-muted hover:text-fg p-1 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      }
    >
      <form onSubmit={handleSave} className="p-4 space-y-3">
          {error && (
            <div className="p-2 rounded bg-app border border-danger text-danger flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {group.ledgerCount > 0 && (
            <div className="p-2 rounded bg-accent-soft border border-accent/40 text-fg">
              Affects <strong>{group.ledgerCount}</strong> active ledger(s) and nested sub-groups. Statement mapping
              and accounting nature update automatically with the new Parent.
            </div>
          )}

          <div>
            <label htmlFor="move-parent-select" className="block text-fg-muted font-semibold mb-1">
              {tr('New Parent Group *')}
            </label>
            <SearchableSelect
              id="move-parent-select"
              ariaLabel="New Parent Group"
              value={targetParentId}
              options={options}
              onChange={setTargetParentId}
              className="py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded bg-app border border-line text-fg-secondary font-semibold"
            >
              {tr('Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded bg-accent text-accent-fg font-bold flex items-center gap-1 disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? tr('Moving...') : tr('Move Group')}</span>
            </button>
          </div>
        </form>
    </ModalShell>
  );
};
