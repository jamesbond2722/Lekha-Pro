import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { Sparkles, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

interface VoucherVisualGridProps {
  form: VoucherFormReturn;
}

export const VoucherVisualGrid: React.FC<VoucherVisualGridProps> = ({ form }) => {
  const {
    ledgers,
    givingLedgerId,
    setGivingLedgerId,
    receivingLedgerId,
    setReceivingLedgerId,
    visualAmountRupees,
    setVisualAmountRupees,
    syncVisualToEntries
  } = form;

  return (
    <div className="space-y-4">
      <div className="bg-[#12273F] p-4 rounded-lg border border-[#23456C]">
        <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2 font-mono flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Beginner Visual Mode: Two-Box Money Movement</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
          {/* Giving / Credit / Out */}
          <div className="bg-[#0D1D2E] p-4 rounded-lg border-2 border-rose-800/60 shadow-inner">
            <div className="flex items-center justify-between pb-2 border-b border-rose-900/50">
              <span className="text-xs font-bold uppercase text-rose-400 flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4" />
                <span>Giving / Credit (From Account)</span>
              </span>
              <span className="text-[10px] bg-rose-950 text-rose-300 px-1.5 py-0.5 rounded font-mono">
                Credit (Cr)
              </span>
            </div>

            <div className="mt-3">
              <label className="block text-[11px] text-slate-400 mb-1">Select Source Account</label>
              <select
                value={givingLedgerId}
                onChange={(e) => {
                  setGivingLedgerId(e.target.value);
                  syncVisualToEntries(visualAmountRupees, e.target.value, receivingLedgerId);
                }}
                className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs text-white focus:outline-none font-semibold"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.groupName || l.groupId})
                  </option>
                ))}
              </select>
            </div>

            {/* Quick chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ledgers.filter(l => l.isBankOrCash).map(l => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setGivingLedgerId(l.id);
                    syncVisualToEntries(visualAmountRupees, l.id, receivingLedgerId);
                  }}
                  className={`text-[10px] px-2 py-1 rounded border transition ${
                    givingLedgerId === l.id
                      ? 'bg-rose-900 text-white border-rose-500 font-bold'
                      : 'bg-[#122A44] text-slate-300 border-[#22456C]'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>

          {/* Receiving / Debit / In */}
          <div className="bg-[#0D1D2E] p-4 rounded-lg border-2 border-emerald-800/60 shadow-inner">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-900/50">
              <span className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                <ArrowDownLeft className="w-4 h-4" />
                <span>Receiving / Debit (To Account)</span>
              </span>
              <span className="text-[10px] bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                Debit (Dr)
              </span>
            </div>

            <div className="mt-3">
              <label className="block text-[11px] text-slate-400 mb-1">Select Destination Account</label>
              <select
                value={receivingLedgerId}
                onChange={(e) => {
                  setReceivingLedgerId(e.target.value);
                  syncVisualToEntries(visualAmountRupees, givingLedgerId, e.target.value);
                }}
                className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs text-white focus:outline-none font-semibold"
              >
                {ledgers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.groupName || l.groupId})
                  </option>
                ))}
              </select>
            </div>

            {/* Quick chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ledgers.filter(l => l.groupId.includes('expenses') || l.groupId.includes('debtors') || l.groupId.includes('creditors')).slice(0, 4).map(l => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setReceivingLedgerId(l.id);
                    syncVisualToEntries(visualAmountRupees, givingLedgerId, l.id);
                  }}
                  className={`text-[10px] px-2 py-1 rounded border transition ${
                    receivingLedgerId === l.id
                      ? 'bg-emerald-900 text-white border-emerald-500 font-bold'
                      : 'bg-[#122A44] text-slate-300 border-[#22456C]'
                  }`}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Amount input for visual mode */}
        <div className="mt-4 bg-[#0B1A2C] p-3 rounded-lg border border-[#23456C] flex items-center space-x-3">
          <div className="text-xs font-bold uppercase text-amber-300 font-mono">Amount (₹):</div>
          <input
            type="number"
            step="0.01"
            placeholder="Enter transaction amount"
            value={visualAmountRupees}
            onChange={(e) => {
              setVisualAmountRupees(e.target.value);
              syncVisualToEntries(e.target.value, givingLedgerId, receivingLedgerId);
            }}
            className="flex-1 bg-[#10243C] border border-[#2C4F76] rounded px-3 py-2 text-base font-mono font-bold text-white focus:outline-none focus:border-[#F7B500]"
          />
        </div>
      </div>
    </div>
  );
};
