import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Godown } from '../../types';
import { generateId } from '../../utils/formatters';
import { Check, AlertCircle } from 'lucide-react';

interface CreateGodownFormProps {
  initialGodown?: Godown | null;
  onSuccess?: (createdId: string, createdName: string, type: 'godown') => void;
  onCancel: () => void;
}

export const CreateGodownForm: React.FC<CreateGodownFormProps> = ({
  initialGodown,
  onSuccess,
  onCancel
}) => {
  const { saveGodown } = useApp();
  const [name, setName] = useState(initialGodown?.name || '');
  const [location, setLocation] = useState(initialGodown?.location || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a godown / location name.');
      return;
    }

    try {
      const gdn: Godown = {
        id: initialGodown?.id || generateId('gdn'),
        name: trimmed,
        location: location.trim() || null,
        isDefault: initialGodown?.isDefault ?? false
      };
      await saveGodown(gdn);
      if (onSuccess) onSuccess(gdn.id, gdn.name, 'godown');
    } catch (err: any) {
      setError(err?.message || 'Failed to save godown.');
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
          Godown / Warehouse Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Shop Warehouse, Factory Storage, Regional Depot"
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-fg-muted mb-1">
          Location / Address (Optional)
        </label>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Plot 42, MIDC Industrial Area"
          className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
        />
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
          <span>{initialGodown ? 'Update Godown' : 'Save Godown'}</span>
        </button>
      </div>
    </form>
  );
};
