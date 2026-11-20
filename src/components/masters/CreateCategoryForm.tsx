import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StockCategory } from '../../types';
import { generateId } from '../../utils/formatters';
import { Check, AlertCircle } from 'lucide-react';

interface CreateCategoryFormProps {
  initialCategory?: StockCategory | null;
  onSuccess?: (createdId: string, createdName: string, type: 'category') => void;
  onCancel: () => void;
}

export const CreateCategoryForm: React.FC<CreateCategoryFormProps> = ({
  initialCategory,
  onSuccess,
  onCancel
}) => {
  const { saveCategory } = useApp();
  const [name, setName] = useState(initialCategory?.name || '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }

    try {
      const cat: StockCategory = {
        id: initialCategory?.id || generateId('cat'),
        name: trimmed
      };
      await saveCategory(cat);
      if (onSuccess) onSuccess(cat.id, cat.name, 'category');
    } catch (err: any) {
      setError(err?.message || 'Failed to save category.');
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
          Stock Category Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Hardware, Consumables, Accessories"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
        <p className="text-[11px] text-slate-400 mt-1">
          Categories allow grouping stock items across different groups (parallel classification).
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
          <span>{initialCategory ? 'Update Category' : 'Save Category'}</span>
        </button>
      </div>
    </form>
  );
};
