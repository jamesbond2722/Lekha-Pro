import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StockGroup } from '../../types';
import { generateId } from '../../utils/formatters';
import { Check, AlertCircle } from 'lucide-react';

interface CreateStockGroupFormProps {
  initialGroup?: StockGroup | null;
  onSuccess?: (createdId: string, createdName: string, type: 'stockGroup') => void;
  onCancel: () => void;
}

export const CreateStockGroupForm: React.FC<CreateStockGroupFormProps> = ({
  initialGroup,
  onSuccess,
  onCancel
}) => {
  const { stockGroups, saveStockGroup } = useApp();

  const [name, setName] = useState(initialGroup?.name || '');
  const [parentGroupId, setParentGroupId] = useState<string>(initialGroup?.parentGroupId || '');
  const [error, setError] = useState<string | null>(null);

  // Exclude current group from parent options if in alter mode
  const availableParents = stockGroups.filter(
    (g) => !initialGroup || g.id !== initialGroup.id
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Please enter a stock group name.');
      return;
    }

    try {
      const groupData: StockGroup = {
        id: initialGroup?.id || generateId('sg'),
        name: trimmedName,
        parentGroupId: parentGroupId || null
      };

      await saveStockGroup(groupData);
      if (onSuccess) {
        onSuccess(groupData.id, groupData.name, 'stockGroup');
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to save stock group.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-2.5 bg-rose-950/80 border border-rose-500 rounded text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">
          Stock Group Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Electronics, Mobiles, Smartphones"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Under (Parent Stock Group)
        </label>
        <select
          value={parentGroupId}
          onChange={(e) => setParentGroupId(e.target.value)}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-xs text-white focus:outline-none"
        >
          <option value="">Primary (Top Level / Root)</option>
          {availableParents.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <p className="text-[11px] text-slate-400 mt-1">
          Supports unlimited nesting (e.g. Electronics → Mobiles → Smartphones).
        </p>
      </div>

      <div className="flex justify-end space-x-2 pt-3 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{initialGroup ? 'Update Stock Group' : 'Save Stock Group'}</span>
        </button>
      </div>
    </form>
  );
};
