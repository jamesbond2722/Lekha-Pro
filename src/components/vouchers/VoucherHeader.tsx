import React from 'react';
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

  return (
    <>
      {/* Top Header */}
      <div className="bg-[#183556] px-4 py-2.5 border-b border-[#2C4F76] flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3">
          <span className="font-mono text-xs bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded font-extrabold uppercase">
            {activeType} Voucher
          </span>
          <div className="text-sm font-bold text-white font-mono flex items-center space-x-2">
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
                className={`px-2 py-1 rounded text-xs font-semibold transition ${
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
            className="text-xs px-2.5 py-1 rounded bg-[#132A44] hover:bg-[#1A385C] border border-[#2C4F76] text-amber-300 font-mono font-medium"
          >
            Mode: {isVisualMode ? 'Visual' : 'Classic Dr/Cr'}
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
      <div className="bg-[#12273F] px-4 py-2 border-b border-[#203F64] grid grid-cols-2 md:grid-cols-4 gap-3 text-xs shrink-0">
        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase">Voucher No.</label>
          <input
            type="text"
            value={voucherNumber}
            onChange={(e) => setVoucherNumber(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs font-mono font-bold text-amber-300 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase">Voucher Date</label>
          <input
            type="date"
            value={voucherDate}
            onChange={(e) => setVoucherDate(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-[10px] font-mono text-slate-400 uppercase">Ref / Bill No.</label>
          <input
            type="text"
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            placeholder="e.g. PO-8891"
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs text-white focus:outline-none"
          />
        </div>

        {(activeType === 'Sales' || activeType === 'Purchase') && (
          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase">Supply Type</label>
            <div className="flex items-center space-x-1 mt-1">
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${isInterState ? 'bg-purple-950 text-purple-300 border border-purple-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}`}>
                {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};
