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
        <div className="p-2.5 bg-app border border-danger rounded text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-danger shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase text-accent font-mono mb-1">
          Stock Group Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Electronics, Mobiles, Smartphones"
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-fg-muted mb-1">
          Under (Parent Stock Group)
        </label>
        <select
          value={parentGroupId}
          onChange={(e) => setParentGroupId(e.target.value)}
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-xs text-fg focus:outline-none"
        >
          <option value="">Primary (Top Level / Root)</option>
          {availableParents.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-fg-muted mt-1">
          Supports unlimited nesting (e.g. Electronics → Mobiles → Smartphones).
        </p>
      </div>

      <div className="flex justify-end space-x-2 pt-3 border-t border-line">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-surface hover:bg-surface text-fg-muted text-xs font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-surface hover:bg-surface text-fg text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{initialGroup ? 'Update Stock Group' : 'Save Stock Group'}</span>
        </button>
      </div>
    </form>
  );
};
