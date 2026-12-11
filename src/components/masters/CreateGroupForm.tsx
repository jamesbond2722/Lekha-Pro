import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { AccountGroup } from '../../types';
import { generateId } from '../../utils/formatters';
import { getStatementLineDisplay } from '../../utils/statementLines';
import { Check, AlertCircle, AlertTriangle, Info, Trash2 } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';
import { SearchableSelect } from '../common/SearchableSelect';
import { focusNextFormControl, handleMasterFormKeyDown } from '../../utils/formEnterFlow';
import { useTranslation } from '../../i18n/LanguageContext';
import { GroupNatureAndMappingSection } from './GroupNatureAndMappingSection';
import { GroupListPane } from './GroupListPane';
import { appConfirm } from '../../utils/appDialog';
import {
  PRIMARY_PARENT_SENTINEL,
  buildHierarchicalGroupOptions,
  getFallbackStatementLines,
  pickDefaultLineForNature,
  type DbStatementLineItem
} from '../../shared/groupOptionHierarchy';

interface CreateGroupFormProps {
  groupToEdit?: AccountGroup | null;
  initialParentId?: string | null;
  onSuccess?: (createdId: string, createdName: string, type: 'group') => void;
  onCancel: () => void;
}

export const CreateGroupForm: React.FC<CreateGroupFormProps> = ({
  groupToEdit,
  initialParentId,
  onSuccess,
  onCancel
}) => {
  const { groups, refreshData, deleteGroup } = useApp();
  const { tr, tm } = useTranslation();

  const resolveInitialParent = () => {
    if (groupToEdit) return groupToEdit.parentGroupId ? groupToEdit.parentGroupId : PRIMARY_PARENT_SENTINEL;
    if (initialParentId !== undefined) return initialParentId === null ? PRIMARY_PARENT_SENTINEL : initialParentId;
    return groups[0]?.id || PRIMARY_PARENT_SENTINEL;
  };

  const [groupName, setGroupName] = useState(groupToEdit?.name || '');
  const [alias, setAlias] = useState(groupToEdit?.alias || '');
  const [parentId, setParentId] = useState<string>(resolveInitialParent);
  const [primaryNature, setPrimaryNature] = useState<'Asset' | 'Liability' | 'Income' | 'Expense'>(
    (groupToEdit?.nature as any) || 'Asset'
  );
  const [affectsGrossProfit, setAffectsGrossProfit] = useState<boolean>(Boolean(groupToEdit?.affectsGrossProfit));
  const [behavesLikeSubledger, setBehavesLikeSubledger] = useState<boolean>(Boolean(groupToEdit?.behavesLikeSubledger));
  const [nettDebitCredit, setNettDebitCredit] = useState<boolean>(Boolean(groupToEdit?.nettDebitCredit));
  const [fsLineCode, setFsLineCode] = useState<string | null>(
    groupToEdit?.fsLineCode || (groupToEdit as any)?.fs_line_code || null
  );
  const [isOverride, setIsOverride] = useState(false);
  const [dbLines, setDbLines] = useState<DbStatementLineItem[]>([]);
  const [impact, setImpact] = useState({ childGroupCount: 0, totalLedgerCount: 0 });
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const isPrimary = parentId === PRIMARY_PARENT_SENTINEL;
  const selectedParent = !isPrimary ? groups.find((g) => g.id === parentId) : undefined;
  const effectiveNature = (selectedParent?.nature || primaryNature || 'Asset') as
    | 'Asset'
    | 'Liability'
    | 'Income'
    | 'Expense';

  useEffect(() => {
    const db = getLekhaDb();
    if (!db?.query) return;
    db.query('group:getStatementLines').then((res: any) => { if (Array.isArray(res)) setDbLines(res); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!groupToEdit?.id) return;
    const db = getLekhaDb();
    if (!db?.query) return;
    db.query('group:getImpact', { id: groupToEdit.id })
      .then((res: any) => {
        if (res && typeof res === 'object') {
          setImpact({
            childGroupCount: Number(res.childGroupCount || 0),
            totalLedgerCount: Number(res.totalLedgerCount || 0)
          });
        }
      })
      .catch(() => {});
  }, [groupToEdit?.id]);

  useEffect(() => {
    if (groupToEdit) {
      setGroupName(groupToEdit.name || '');
      setAlias(groupToEdit.alias || '');
      setParentId(groupToEdit.parentGroupId ? groupToEdit.parentGroupId : PRIMARY_PARENT_SENTINEL);
      setPrimaryNature((groupToEdit.nature as any) || 'Asset');
      setAffectsGrossProfit(Boolean(groupToEdit.affectsGrossProfit));
      setBehavesLikeSubledger(Boolean(groupToEdit.behavesLikeSubledger));
      setNettDebitCredit(Boolean(groupToEdit.nettDebitCredit));
      setFsLineCode(groupToEdit.fsLineCode || (groupToEdit as any).fs_line_code || null);
      setIsOverride(false);
    } else if (initialParentId !== undefined) {
      setParentId(initialParentId === null ? PRIMARY_PARENT_SENTINEL : initialParentId);
    }
  }, [groupToEdit, initialParentId]);

  const availableLinesForNature = useMemo(() => {
    if (dbLines.length > 0) {
      const matched = dbLines.filter((l) => l.nature === effectiveNature);
      if (matched.length > 0) return matched.map((l) => ({ lineCode: l.lineCode, label: l.label }));
    }
    return getFallbackStatementLines(effectiveNature);
  }, [dbLines, effectiveNature]);

  useEffect(() => {
    if (!isPrimary && selectedParent && !isOverride) {
      setFsLineCode(selectedParent.fsLineCode || (selectedParent as any).fs_line_code || null);
      if (!groupToEdit) setAffectsGrossProfit(Boolean(selectedParent.affectsGrossProfit));
    }
  }, [isPrimary, selectedParent, isOverride, groupToEdit]);

  useEffect(() => {
    if (!isPrimary) return;
    const valid = availableLinesForNature.some((l) => l.lineCode === fsLineCode);
    if (!valid || !fsLineCode) {
      const suggested = pickDefaultLineForNature(primaryNature, affectsGrossProfit, availableLinesForNature);
      if (suggested) setFsLineCode(suggested);
    }
  }, [isPrimary, primaryNature, affectsGrossProfit, availableLinesForNature, fsLineCode]);

  const handleNatureSelect = (nat: 'Asset' | 'Liability' | 'Income' | 'Expense') => {
    setPrimaryNature(nat);
    const nextGp = nat === 'Income' || nat === 'Expense' ? affectsGrossProfit : false;
    if (nat === 'Asset' || nat === 'Liability') setAffectsGrossProfit(false);
    const lines =
      dbLines.length > 0
        ? dbLines.filter((l) => l.nature === nat).map((l) => ({ lineCode: l.lineCode, nature: l.nature }))
        : getFallbackStatementLines(nat);
    setFsLineCode(pickDefaultLineForNature(nat, nextGp, lines));
  };

  const parentOptions = useMemo(
    () =>
      buildHierarchicalGroupOptions({
        groups,
        tm,
        tr,
        excludeSubtreeOfId: groupToEdit?.id,
        includePrimaryOption: true
      }),
    [groups, tm, tr, groupToEdit?.id]
  );

  const lineDisplay = useMemo(() => {
    if (!fsLineCode) return null;
    const dbMatch = dbLines.find((l) => l.lineCode === fsLineCode);
    return dbMatch ? `${dbMatch.label} (${dbMatch.lineCode})` : getStatementLineDisplay(fsLineCode);
  }, [fsLineCode, dbLines]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!groupName.trim()) return setError('Group Name is required.');
    const isSuspense = groupName.trim().toLowerCase() === 'suspense a/c';
    if (!fsLineCode && !isSuspense) {
      return setError('Cannot save group without a valid financial statement line mapping.');
    }

    try {
      const db = getLekhaDb();
      const targetId = groupToEdit?.id || `grp_${generateId('custom')}`;
      const payload = {
        id: targetId,
        name: groupName.trim(),
        alias: alias.trim() || null,
        parent_group_id: isPrimary ? null : parentId,
        nature: effectiveNature,
        affects_gross_profit: effectiveNature === 'Income' || effectiveNature === 'Expense' ? affectsGrossProfit : false,
        behaves_like_subledger: behavesLikeSubledger,
        nett_debit_credit: nettDebitCredit,
        fs_line_code: fsLineCode
      };

      if (db?.query) {
        await db.query(groupToEdit ? 'group:update' : 'group:insert', payload);
        await refreshData();
      }
      onSuccess?.(targetId, groupName.trim(), 'group');
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  const handleDeleteCurrent = async () => {
    if (!groupToEdit || groupToEdit.isSystem) return;
    if (!(await appConfirm(`Delete group "${groupToEdit.name}"?`, 'Delete Group'))) return;
    try { await deleteGroup(groupToEdit.id); onCancel(); } catch (err: any) { setError(err?.message || String(err)); }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.altKey && e.key.toLowerCase() === 'q') { e.preventDefault(); onCancel(); return; }
        if (e.altKey && e.key.toLowerCase() === 'a') { e.preventDefault(); formRef.current?.requestSubmit(); return; }
        if (e.altKey && e.key.toLowerCase() === 'd' && groupToEdit && !groupToEdit.isSystem) { e.preventDefault(); void handleDeleteCurrent(); return; }
        handleMasterFormKeyDown(e);
      }}
      className="space-y-3 text-xs"
    >
      {error && <div className="p-2.5 rounded bg-app border border-danger text-danger flex items-center gap-2"><AlertCircle className="w-4 h-4 text-danger shrink-0" /><span>{error}</span></div>}
      {groupToEdit?.isSystem && <div className="p-2 rounded bg-app border border-line text-fg-secondary flex items-center gap-2"><Info className="w-4 h-4 text-accent shrink-0" /><span>Built-in starter group: you can rename or change its Parent Group (protected from deletion).</span></div>}
      {groupToEdit && (impact.childGroupCount > 0 || impact.totalLedgerCount > 0) && (
        <div className="p-2.5 rounded bg-accent-soft border border-accent/40 text-fg flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
          <span>Contains <strong>{impact.childGroupCount}</strong> sub-group(s) and <strong>{impact.totalLedgerCount}</strong> active ledger(s). Updating cascades automatically.</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[1fr_235px] gap-4 items-start">
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2.5">
            <div>
              <label htmlFor="group-name-input" className="block text-accent font-bold uppercase font-mono mb-1">{tr('Group Name *')}</label>
              <input id="group-name-input" type="text" required autoFocus value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder={tr('e.g. North Zone Debtors')} className="w-full bg-app border border-line focus:border-accent rounded px-3 py-1.5 text-sm text-fg focus:outline-none" />
            </div>
            <div>
              <label htmlFor="group-alias-input" className="block text-fg-muted font-semibold mb-1">{tr('(alias)')}</label>
              <input id="group-alias-input" type="text" value={alias} onChange={(e) => setAlias(e.target.value)} placeholder={tr('Short code / alias')} className="w-full bg-app border border-line focus:border-accent rounded px-2.5 py-1.5 text-sm text-fg focus:outline-none" />
            </div>
          </div>

          <div>
            <label htmlFor="group-parent-select" className="block text-fg-muted font-semibold mb-1">{tr('Under (Parent Group) *')}</label>
            <SearchableSelect id="group-parent-select" ariaLabel="Under (Parent Group)" value={parentId} options={parentOptions} onChange={(id) => { setParentId(id); setIsOverride(false); }} onEnter={() => focusNextFormControl(formRef.current, document.getElementById('group-parent-select'))} placeholder={tr('Choose "None — Top-Level (Primary)" or search parent group...')} className="py-1.5 text-sm" />
          </div>

          <GroupNatureAndMappingSection
            isPrimary={isPrimary}
            primaryNature={primaryNature}
            effectiveNature={effectiveNature}
            affectsGrossProfit={affectsGrossProfit}
            isOverride={isOverride}
            fsLineCode={fsLineCode}
            lineDisplay={lineDisplay}
            availableLines={availableLinesForNature}
            onSelectPrimaryNature={handleNatureSelect}
            onToggleGrossProfit={(checked) => { setAffectsGrossProfit(checked); if (isPrimary) setFsLineCode(pickDefaultLineForNature(primaryNature, checked, availableLinesForNature)); }}
            onToggleOverride={setIsOverride}
            onSelectLineCode={setFsLineCode}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-line bg-app cursor-pointer">
              <span className="text-fg-secondary">{tr('Group behaves like a sub-ledger')}</span>
              <input type="checkbox" checked={behavesLikeSubledger} onChange={(e) => setBehavesLikeSubledger(e.target.checked)} className="accent-[var(--accent)]" />
            </label>
            <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-line bg-app cursor-pointer">
              <span className="text-fg-secondary">{tr('Nett Debit/Credit Balances')}</span>
              <input type="checkbox" checked={nettDebitCredit} onChange={(e) => setNettDebitCredit(e.target.checked)} className="accent-[var(--accent)]" />
            </label>
          </div>
        </div>

        <GroupListPane options={parentOptions} selectedId={parentId} onSelect={(id) => { setParentId(id); setIsOverride(false); }} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="px-3.5 py-1.5 rounded-lg bg-app border border-line hover:border-accent text-fg-secondary text-xs font-semibold">
            <u>Q</u>: {tr('Quit (Esc)')}
          </button>
          {groupToEdit && !groupToEdit.isSystem && (
            <button type="button" onClick={() => void handleDeleteCurrent()} className="px-3 py-1.5 rounded-lg bg-app border border-danger/50 text-danger hover:bg-danger/10 text-xs font-semibold flex items-center gap-1">
              <Trash2 className="w-3.5 h-3.5" />
              <span><u>D</u>: {tr('Delete')}</span>
            </button>
          )}
        </div>
        <button type="submit" className="px-5 py-1.5 rounded-lg bg-accent hover:opacity-95 text-accent-fg text-xs font-bold flex items-center space-x-1.5 shadow-sm">
          <Check className="w-3.5 h-3.5" />
          <span><u>A</u>: {tr(groupToEdit ? 'Accept / Update Group' : 'Accept / Save Group')}</span>
        </button>
      </div>
    </form>
  );
};
