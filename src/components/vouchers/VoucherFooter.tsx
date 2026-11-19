import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise, numberToIndianWords } from '../../utils/formatters';
import { Check, CheckCircle2, AlertCircle } from 'lucide-react';

interface VoucherFooterProps {
  form: VoucherFormReturn;
}

export const VoucherFooter: React.FC<VoucherFooterProps> = ({ form }) => {
  const {
    narration,
    setNarration,
    validation,
    handleSave,
    onClose
  } = form;

  return (
    <>
      {/* Narration box */}
      <div className="bg-[#12273F] p-3 rounded-lg border border-[#23456C]">
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Narration (Notes / Remarks)
        </label>
        <input
          type="text"
          value={narration}
          onChange={(e) => setNarration(e.target.value)}
          placeholder="e.g. Being payment made against Invoice #..."
          className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
        />
      </div>

      {/* Amount in words banner */}
      <div className="text-xs text-slate-300 font-mono bg-[#0B1A2C] px-3 py-1.5 rounded border border-[#203F64] flex items-center justify-between">
        <span className="text-slate-400">Amount in Words:</span>
        <span className="font-semibold text-amber-300">
          {numberToIndianWords(validation.totalDrPaise)}
        </span>
      </div>

      {/* STRICT DOUBLE-ENTRY ENFORCEMENT FOOTER */}
      <div className="bg-[#0B1A2C] border-t border-[#2C4F76] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        {/* Double-entry verification status banner */}
        <div className="flex items-center space-x-3">
          {validation.isBalanced ? (
            <div className="flex items-center space-x-2 text-emerald-400 bg-emerald-950/60 px-3 py-1.5 rounded border border-emerald-800 text-xs font-mono font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>
                ✓ BALANCED: Dr {formatPaise(validation.totalDrPaise)} = Cr {formatPaise(validation.totalCrPaise)} (Diff: ₹0.00)
              </span>
            </div>
          ) : (
            <div className="flex items-center space-x-2 text-red-400 bg-red-950/60 px-3 py-1.5 rounded border border-red-800 text-xs font-mono font-semibold">
              <AlertCircle className="w-4 h-4 text-red-400" />
              <span>
                ✗ UNBALANCED: Dr {formatPaise(validation.totalDrPaise)} ≠ Cr {formatPaise(validation.totalCrPaise)} (Diff: {formatPaise(validation.diffPaise)})
              </span>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
          >
            Cancel (Esc)
          </button>

          <button
            type="button"
            disabled={!validation.isBalanced}
            onClick={handleSave}
            className={`px-5 py-2 rounded text-xs font-bold flex items-center space-x-1.5 shadow-lg transition ${
              validation.isBalanced
                ? 'bg-[#107C41] hover:bg-[#149950] text-white cursor-pointer ring-2 ring-emerald-500/50'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
            }`}
            title={validation.isBalanced ? 'Save Voucher (Ctrl+A)' : 'Voucher must be strictly balanced before saving'}
          >
            <Check className="w-4 h-4" />
            <span>Save Voucher (Ctrl+A)</span>
          </button>
        </div>
      </div>
    </>
  );
};
