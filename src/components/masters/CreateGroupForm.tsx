import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { generateId } from '../../utils/formatters';
import { getStatementLineDisplay, STATEMENT_LINE_LABELS } from '../../utils/statementLines';
import { Check, AlertCircle } from 'lucide-react';
import { getLekhaDb } from '../../services/storage';

interface CreateGroupFormProps {
  onSuccess?: (createdId: string, createdName: string, type: 'group') => void;
  onCancel: () => void;
}

export const CreateGroupForm: React.FC<CreateGroupFormProps> = ({ onSuccess, onCancel }) => {
  const { groups, refreshData } = useApp();

  const [groupName, setGroupName] = useState('');
  const [parentId, setParentId] = useState(groups[0]?.id || '');
  const [fsLineCode, setFsLineCode] = useState<string | null>(null);
  const [isOverride, setIsOverride] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedParent = groups.find((g) => g.id === parentId);

  // Auto-inherit fs_line_code from parent
  useEffect(() => {
    if (selectedParent && !isOverride) {
      setFsLineCode(selectedParent.fsLineCode || (selectedParent as any).fs_line_code || null);
    }
  }, [parentId, selectedParent, isOverride]);

  const lineDisplay = getStatementLineDisplay(fsLineCode);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!groupName.trim()) {
      setError('Group Name is required.');
      return;
    }
    if (!parentId) {
      setError('Parent Group is required.');
      return;
    }
    if (!fsLineCode) {
      setError('Cannot save group without a valid financial statement line mapping.');
      return;
    }

    try {
      const db = getLekhaDb();
      const newId = `grp_${generateId('custom')}`;
      const nature = selectedParent?.nature || 'Asset';
      const affectsGrossProfit = selectedParent?.affectsGrossProfit || false;

      if (db?.query) {
        await db.query('group:insert', {
          id: newId,
          name: groupName.trim(),
          parent_group_id: parentId,
          nature,
          affects_gross_profit: affectsGrossProfit,
          fs_line_code: fsLineCode
        });
        await refreshData();
      }

      if (onSuccess) {
        onSuccess(newId, groupName.trim(), 'group');
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      {error && (
        <div className="p-2.5 rounded bg-rose-950/80 border border-rose-700 text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-amber-300 font-bold uppercase font-mono mb-1">
          Group Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder="e.g. North Zone Debtors or Factory Overheads"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-slate-300 font-semibold mb-1">
          Under (Parent Group) *
        </label>
        <select
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        >
          {groups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name} ({grp.nature})
            </option>
          ))}
        </select>
      </div>

      {/* Live Plain-English Statement Mapping Preview */}
      <div className="bg-[#0B1A2C] border border-[#1C3E60] rounded-lg p-3 space-y-1.5">
        <div className="text-[11px] font-mono font-bold uppercase text-slate-400">
          Financial Statement Mapping (Auto-Inherited)
        </div>
        {lineDisplay ? (
          <div className="text-emerald-400 font-medium flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>This will appear in the {lineDisplay}</span>
          </div>
        ) : (
          <div className="text-rose-400 font-medium flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span>Unmapped group: Please select a valid statement line</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <input
          type="checkbox"
          id="chkOverride"
          checked={isOverride}
          onChange={(e) => setIsOverride(e.target.checked)}
          className="rounded border-[#2C4F76] bg-[#0B1A2C] text-[#F7B500] focus:ring-0"
        />
        <label htmlFor="chkOverride" className="text-slate-300 cursor-pointer">
          Override statement line (Advanced)
        </label>
      </div>

      {isOverride && (
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Select Statement Line</label>
          <select
            value={fsLineCode || ''}
            onChange={(e) => setFsLineCode(e.target.value || null)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            {Object.entries(STATEMENT_LINE_LABELS).map(([code, item]) => (
              <option key={code} value={code}>
                [{item.statement}] {item.label} ({code})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex justify-end space-x-2 pt-3 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Group</span>
        </button>
      </div>
    </form>
  );
};
