import React, { useState } from 'react';
import { ModalShell } from '../common/ModalShell';

interface SaveViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}

export const SaveViewModal: React.FC<SaveViewModalProps> = ({ isOpen, onClose, onSave }) => {
  const [viewNameInput, setViewNameInput] = useState('');

  const handleConfirm = () => {
    if (viewNameInput.trim()) {
      onSave(viewNameInput.trim());
      onClose();
      setViewNameInput('');
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onDismiss={onClose}
      onConfirm={handleConfirm}
      ariaLabel="Save Current View"
      maxWidthClass="max-w-xs"
      panelClassName="bg-app rounded-lg"
    >
      <div className="p-4 space-y-3">
        <h3 className="text-sm font-semibold text-fg">Save Current View</h3>
        <input
          type="text"
          value={viewNameInput}
          onChange={(e) => setViewNameInput(e.target.value)}
          placeholder="View name (e.g. Sales > 50k)"
          className="w-full px-3 py-1.5 bg-surface border border-line rounded text-xs text-fg focus:outline-none focus:border-accent"
          autoFocus
        />
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 text-xs bg-surface hover:bg-app rounded text-fg"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="px-3 py-1 text-xs bg-accent hover:bg-accent font-semibold text-accent-fg rounded"
          >
            Save
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
