import React, { useEffect } from 'react';
import { CheckCircle2, Plus, X } from 'lucide-react';
import { VoucherType } from '../../types';

interface VoucherSavedPromptProps {
  isOpen: boolean;
  voucherType: VoucherType;
  voucherNumber: string;
  onNewVoucher: () => void;
  onClose: () => void;
}

export const VoucherSavedPrompt: React.FC<VoucherSavedPromptProps> = ({
  isOpen,
  voucherType,
  voucherNumber,
  onNewVoucher,
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onNewVoucher();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onNewVoucher, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-emerald-500 rounded-xl shadow-2xl w-full max-w-md p-6 text-slate-100 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center space-x-3 text-emerald-400 mb-2">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <h3 className="text-base font-bold text-white font-mono uppercase">
            Voucher Posted Successfully!
          </h3>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed font-mono">
          <span className="text-emerald-300 font-bold">{voucherType}</span> ({voucherNumber}) has been recorded in the accounts and inventory.
        </p>

        <div className="mt-6 flex items-center justify-end space-x-3 pt-3 border-t border-[#1C3E60]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center space-x-1"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close (Esc)</span>
          </button>

          <button
            type="button"
            onClick={onNewVoucher}
            className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md ring-2 ring-emerald-500/50"
          >
            <Plus className="w-4 h-4" />
            <span>New {voucherType} (Enter)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
