import React from 'react';
import { Ledger } from '../../types';
import { ArrowRight } from 'lucide-react';

interface YearEndNextFyStepProps {
  ledgers: Ledger[];
  selectedCapitalLedger: string;
  onSelectCapitalLedger: (id: string) => void;
  closingReason: string;
  onChangeClosingReason: (reason: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export const YearEndNextFyStep: React.FC<YearEndNextFyStepProps> = ({
  ledgers,
  selectedCapitalLedger,
  onSelectCapitalLedger,
  closingReason,
  onChangeClosingReason,
  onBack,
  onNext
}) => {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-bold font-mono uppercase tracking-wider text-slate-300">
        Next Financial Year Settings
      </h3>
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-mono text-slate-400 mb-1">
            P&L Profit/Loss Target Capital Ledger:
          </label>
          <select
            value={selectedCapitalLedger}
            onChange={(e) => onSelectCapitalLedger(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F7B500]"
          >
            <option value="">-- Automatic Capital / Reserves Allocation --</option>
            {ledgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.groupName || l.groupId})
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-400 mt-1">
            Calculated net profit or loss will be automatically rolled into this ledger's opening balance.
          </p>
        </div>
        <div>
          <label className="block text-xs font-mono text-slate-400 mb-1">
            Audit Closing Reason / Note:
          </label>
          <input
            type="text"
            value={closingReason}
            onChange={(e) => onChangeClosingReason(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#F7B500]"
          />
        </div>
      </div>
      <div className="flex justify-between pt-4">
        <button
          onClick={onBack}
          className="px-4 py-2 rounded bg-slate-800 text-slate-300 text-xs font-mono"
        >
          Back
        </button>
        <button
          onClick={onNext}
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-mono font-bold flex items-center space-x-2"
        >
          <span>Review & Confirm</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
