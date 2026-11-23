import React, { useState } from 'react';

interface SaveViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}

export const SaveViewModal: React.FC<SaveViewModalProps> = ({ isOpen, onClose, onSave }) => {
  const [viewNameInput, setViewNameInput] = useState('');

  if (!isOpen) return null;

  return (
    <div data-modal-root="true" className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-[#0F2744] border border-[#1E3A5F] p-4 rounded-lg w-80 space-y-3 shadow-2xl">
        <h3 className="text-sm font-semibold text-slate-100">Save Current View</h3>
        <input
          type="text"
          value={viewNameInput}
          onChange={(e) => setViewNameInput(e.target.value)}
          placeholder="View name (e.g. Sales > 50k)"
          className="w-full px-3 py-1.5 bg-[#112240] border border-[#1E3A5F] rounded text-xs text-slate-100 focus:outline-none focus:border-amber-400"
          autoFocus
        />
        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onClose}
            className="px-3 py-1 text-xs bg-slate-700 hover:bg-slate-600 rounded text-slate-200"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              if (viewNameInput.trim()) {
                onSave(viewNameInput.trim());
                onClose();
                setViewNameInput('');
              }
            }}
            className="px-3 py-1 text-xs bg-amber-500 hover:bg-amber-400 font-semibold text-slate-950 rounded"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
