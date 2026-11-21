import React, { useRef, useEffect } from 'react';
import { VoucherType } from '../../types';
import { VoucherFormReturn } from './useVoucherForm';
import { X } from 'lucide-react';

interface VoucherHeaderProps {
  form: VoucherFormReturn;
}

const VOUCHER_TYPES: VoucherType[] = ['Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase'];

export const VoucherHeader: React.FC<VoucherHeaderProps> = ({ form }) => {
  const {
    activeCompany,
    activeType,
    changeVoucherType,
    isVisualMode,
    setIsVisualMode,
    onClose,
    voucherNumber,
    setVoucherNumber,
    voucherDate,
    setVoucherDate,
    referenceNo,
    setReferenceNo,
    isInterState
  } = form;

  const dateInputRef = useRef<HTMLInputElement>(null);
  const refInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Tally standard: auto-focus on date when voucher opens
    setTimeout(() => dateInputRef.current?.focus(), 50);
  }, [activeType]);

  const handleDateKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      refInputRef.current?.focus();
    }
  };

  return (
    <>
      {/* Top Header */}
      <div className="bg-[#183556] px-4 py-2.5 border-b border-[#2C4F76] flex items-center justify-between shrink-0 font-sans">
        <div className="flex items-center space-x-3">
          <span className="text-xs bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded font-bold uppercase">
            {activeType} Voucher
          </span>
          <div className="text-sm font-bold text-white flex items-center space-x-2">
            <span>{activeCompany?.name}</span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {/* Type selector pills */}
          <div className="hidden md:flex bg-[#0D2137] p-0.5 rounded border border-[#274B72]">
            {VOUCHER_TYPES.map((vt) => (
              <button
                key={vt}
                type="button"
                onClick={() => changeVoucherType(vt)}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                  activeType === vt
                    ? 'bg-[#F7B500] text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {vt}
              </button>
            ))}
          </div>

          {/* Mode switch */}
          <button
            onClick={() => setIsVisualMode(!isVisualMode)}
            className="text-xs px-2.5 py-1 rounded bg-[#132A44] hover:bg-[#1A385C] border border-[#2C4F76] text-amber-300 font-medium"
          >
            Mode: {isVisualMode ? 'Visual' : 'Classic Dr/Cr'} (Ctrl+H)
          </button>

          {/* Close */}
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Voucher Meta Strip: Voucher Number, Date, Reference */}
      <div className="bg-[#12273F] px-4 py-2.5 border-b border-[#203F64] grid grid-cols-2 md:grid-cols-4 gap-4 text-xs shrink-0 font-sans">
        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Voucher No.</label>
          <input
            type="text"
            value={voucherNumber}
            onChange={(e) => setVoucherNumber(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2.5 py-1.5 text-xs font-bold text-amber-300 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Voucher Date</label>
          <input
            ref={dateInputRef}
            type="date"
            value={voucherDate}
            onChange={(e) => setVoucherDate(e.target.value)}
            onKeyDown={handleDateKeyDown}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Ref / Bill No.</label>
          <input
            ref={refInputRef}
            type="text"
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            placeholder="e.g. PO-8891"
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
          />
        </div>

        {(activeType === 'Sales' || activeType === 'Purchase') && (
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">Supply Type</label>
            <div className="flex items-center space-x-1 mt-1">
              <span className={`text-xs font-bold px-2.5 py-1 rounded ${isInterState ? 'bg-purple-950 text-purple-300 border border-purple-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}`}>
                {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
