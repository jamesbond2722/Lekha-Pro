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
        <div className="p-2.5 bg-rose-950/80 border border-rose-500 rounded text-rose-200 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">
          Godown / Warehouse Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Shop Warehouse, Factory Storage, Regional Depot"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Location / Address (Optional)
        </label>
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="e.g. Plot 42, MIDC Industrial Area"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
        />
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
          <span>{initialGodown ? 'Update Godown' : 'Save Godown'}</span>
        </button>
      </div>
    </form>
  );
};
