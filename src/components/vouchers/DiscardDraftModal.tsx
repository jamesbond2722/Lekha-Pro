import React from 'react';
import { AlertCircle, X, Check } from 'lucide-react';
import { useShortcut } from '../../shortcuts/useShortcut';

interface DiscardDraftModalProps {
  isOpen: boolean;
  onConfirmDiscard: () => void;
  onCancel: () => void;
}

export const DiscardDraftModal: React.FC<DiscardDraftModalProps> = ({
  isOpen,
  onConfirmDiscard,
  onCancel
}) => {
  useShortcut({
    scope: 'dialog',
    includeGlobal: false,
    enabled: isOpen,
    handlers: {
      dialog_confirm: () => onConfirmDiscard(),
      dialog_dismiss: () => onCancel()
    }
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" data-modal-root="true">
      <div className="bg-[#10243C] border-2 border-amber-500 rounded-xl shadow-2xl w-full max-w-md p-6 text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center space-x-3 text-amber-400 mb-3">
          <AlertCircle className="w-6 h-6 shrink-0" />
          <h3 className="text-base font-bold text-white font-mono uppercase">
            Discard Unsaved Changes?
          </h3>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          You have half-typed voucher entries that have not been saved yet. If you close this tab, these changes will be discarded.
        </p>

        <div className="mt-5 flex items-center justify-end space-x-3 pt-3 border-t border-[#1C3E60]">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center space-x-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Keep Editing (Esc)</span>
          </button>

          <button
            type="button"
            onClick={onConfirmDiscard}
            className="px-4 py-2 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center space-x-1 shadow-md"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Discard Changes (Ctrl+Enter)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
