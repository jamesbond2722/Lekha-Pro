import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { Sparkles, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getPickerLedgers } from '../../shared/ledgerPickerRules';
import { LedgerPicker } from '../common/LedgerPicker';

interface VoucherVisualGridProps {
  form: VoucherFormReturn;
}

export const VoucherVisualGrid: React.FC<VoucherVisualGridProps> = ({ form }) => {
  const {
    ledgers,
    activeType,
    givingLedgerId,
    setGivingLedgerId,
    receivingLedgerId,
    setReceivingLedgerId,
    visualAmountRupees,
    setVisualAmountRupees,
    syncVisualToEntries
  } = form;

  // The same rule table as Classic Mode (Design D6.1). Each side also hides the
  // account already chosen on the other side.
  const { groups } = useApp();
  const givingOptions = getPickerLedgers({
    voucherType: activeType,
    field: 'line',
    ledgers,
    groups,
    otherSideLedgerId: receivingLedgerId
  });
  const receivingOptions = getPickerLedgers({
    voucherType: activeType,
    field: 'line',
    ledgers,
    groups,
    otherSideLedgerId: givingLedgerId
  });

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
              <span className="text-xs bg-rose-950 text-rose-300 px-1.5 py-0.5 rounded font-mono">
                Credit (Cr)
              </span>
            </div>

            <div className="mt-3">
              <label className="block text-xs text-slate-400 mb-1">Select Source Account</label>
              <LedgerPicker
                voucherType={activeType}
                field="line"
                ledgers={ledgers}
                groups={groups}
                value={givingLedgerId}
                otherSideLedgerId={receivingLedgerId}
                onChange={(id) => {
                  setGivingLedgerId(id);
                  syncVisualToEntries(visualAmountRupees, id, receivingLedgerId);
                }}
                placeholder="Search the source account..."
                recentScope="guided-giving"
              />
            </div>

            {/* Quick chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {givingOptions.filter(l => l.isBankOrCash).map(l => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setGivingLedgerId(l.id);
                    syncVisualToEntries(visualAmountRupees, l.id, receivingLedgerId);
                  }}
                  className={`text-xs px-2 py-1 rounded border transition ${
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
              <span className="text-xs bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                Debit (Dr)
              </span>
            </div>

            <div className="mt-3">
              <label className="block text-xs text-slate-400 mb-1">Select Destination Account</label>
              <LedgerPicker
                voucherType={activeType}
                field="line"
                ledgers={ledgers}
                groups={groups}
                value={receivingLedgerId}
                otherSideLedgerId={givingLedgerId}
                onChange={(id) => {
                  setReceivingLedgerId(id);
                  syncVisualToEntries(visualAmountRupees, givingLedgerId, id);
                }}
                placeholder="Search the destination account..."
                recentScope="guided-receiving"
              />
            </div>

            {/* Quick chips */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {receivingOptions.filter(l => !l.isBankOrCash).slice(0, 4).map(l => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    setReceivingLedgerId(l.id);
                    syncVisualToEntries(visualAmountRupees, givingLedgerId, l.id);
                  }}
                  className={`text-xs px-2 py-1 rounded border transition ${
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
