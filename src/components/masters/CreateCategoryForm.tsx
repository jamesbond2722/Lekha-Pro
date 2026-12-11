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
        <div className="p-2.5 bg-app border border-danger rounded text-danger text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-danger shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold uppercase text-accent font-mono mb-1">
          Stock Category Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Hardware, Consumables, Accessories"
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
        />
        <p className="text-xs text-fg-muted mt-1">
          Categories allow grouping stock items across different groups (parallel classification).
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
          <span>{initialCategory ? 'Update Category' : 'Save Category'}</span>
        </button>
      </div>
    </form>
  );
};
