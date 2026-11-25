import React from 'react';
import { WizardData, WizardPartner } from './WizardSteps';
import { Plus, Trash2 } from 'lucide-react';

interface StepProps {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
  /** True once Next was pressed, so messages below the fields can appear. */
  showErrors?: boolean;
}

export const StepOwnerOrPartners: React.FC<StepProps> = ({ data, updateData, showErrors }) => {
  if (data.entityType === 'PROPRIETORSHIP') {
    return (
      <div className="space-y-3 text-xs">
        <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 4: Proprietor Details</div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Proprietor Full Name *</label>
          <input
            type="text"
            required
            autoFocus
            value={data.proprietorName}
            onChange={(e) => updateData({ proprietorName: e.target.value })}
            placeholder="e.g. Ramesh Patel"
            aria-invalid={showErrors && !data.proprietorName.trim()}
            className={`w-full bg-[#0B1A2C] border rounded px-3 py-1.5 text-white focus:outline-none ${
              showErrors && !data.proprietorName.trim() ? 'border-rose-600' : 'border-[#2C4F76]'
            }`}
          />
          {showErrors && !data.proprietorName.trim() && (
            <p role="alert" className="text-xs text-rose-300 mt-1">
              Type the name of the proprietor.
            </p>
          )}
          <p className="text-xs text-slate-400 mt-1">
            LekhaPro will automatically seed "{data.proprietorName || 'Proprietor'} Capital A/c" under Proprietor's Capital Account.
          </p>
        </div>
      </div>
    );
  }

  // Partnership Partner Grid
  const addPartner = () => {
    const nextPartner: WizardPartner = {
      name: `Partner ${data.partners.length + 1}`,
      pan: '',
      sharePercent: 0,
      capitalRupees: 0,
      interestPercent: 10,
      remunerationTerms: ''
    };
    updateData({ partners: [...data.partners, nextPartner] });
  };

  const removePartner = (idx: number) => {
    if (data.partners.length <= 1) return;
    const next = [...data.partners];
    next.splice(idx, 1);
    updateData({ partners: next });
  };

  const updatePartner = (idx: number, patch: Partial<WizardPartner>) => {
    const next = [...data.partners];
    next[idx] = { ...next[idx], ...patch };
    updateData({ partners: next });
  };

  const totalShare = data.partners.reduce((sum, p) => sum + (Number(p.sharePercent) || 0), 0);

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between mb-1">
        <div className="text-xs font-mono text-amber-300 font-bold uppercase">Step 4: Partners & Capital Grid</div>
        <div className="flex items-center space-x-2">
          <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
            totalShare === 100 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-rose-950 text-rose-300 border border-rose-800'
          }`}>
            Total Share: {totalShare}% {totalShare === 100 ? '✓' : '(Must be 100%)'}
          </span>
          <button
            type="button"
            onClick={addPartner}
            className="flex items-center space-x-1 px-2 py-1 rounded bg-[#1B3A5B] hover:bg-[#254F7C] text-[#F7B500] font-mono text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Partner</span>
          </button>
        </div>
      </div>

      <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
        {data.partners.map((p, idx) => (
          <div key={idx} className="bg-[#0B1A2C] border border-[#1C3E60] rounded-lg p-2.5 space-y-2">
            <div className="grid grid-cols-4 gap-2">
              <div className="col-span-2">
                <input
                  type="text"
                  placeholder="Partner Name *"
                  value={p.name}
                  onChange={(e) => updatePartner(idx, { name: e.target.value })}
                  className="w-full bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs"
                />
              </div>
              <div>
                <input
                  type="text"
                  placeholder="PAN"
                  maxLength={10}
                  value={p.pan}
                  onChange={(e) => updatePartner(idx, { pan: e.target.value.toUpperCase() })}
                  className="w-full bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 font-mono uppercase text-white text-xs"
                />
              </div>
              <div className="flex items-center space-x-1">
                <input
                  type="number"
                  placeholder="Share %"
                  value={p.sharePercent || ''}
                  onChange={(e) => updatePartner(idx, { sharePercent: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs"
                />
                {data.partners.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePartner(idx)}
                    className="text-rose-400 hover:text-rose-200 p-1"
                    title="Remove this partner"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs text-slate-400">
              <input
                type="number"
                placeholder="Agreed Capital (₹)"
                value={p.capitalRupees || ''}
                onChange={(e) => updatePartner(idx, { capitalRupees: parseFloat(e.target.value) || 0 })}
                className="bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs"
              />
              <input
                type="number"
                placeholder="Interest %"
                value={p.interestPercent || ''}
                onChange={(e) => updatePartner(idx, { interestPercent: parseFloat(e.target.value) || 0 })}
                className="bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs"
              />
              <input
                type="text"
                placeholder="Remuneration terms"
                value={p.remunerationTerms}
                onChange={(e) => updatePartner(idx, { remunerationTerms: e.target.value })}
                className="bg-[#142C48] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs"
              />
            </div>
          </div>
        ))}
      </div>

      {showErrors && totalShare !== 100 && (
        <p role="alert" className="text-xs text-rose-300">
          The profit shares must add up to exactly 100%. They add up to {totalShare}% now.
        </p>
      )}
      {showErrors && data.partners.some((p) => !p.name.trim()) && (
        <p role="alert" className="text-xs text-rose-300">
          Every partner needs a name.
        </p>
      )}
    </div>
  );
};

export const StepDatesAndLevel: React.FC<StepProps> = ({ data, updateData, showErrors }) => {
  return (
    <div className="space-y-3 text-xs">
      <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 5: Financial Year & ICAI Level</div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">FY Start</label>
          <input
            type="date"
            value={data.financialYearStart}
            onChange={(e) => updateData({ financialYearStart: e.target.value })}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1.5 text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">FY End</label>
          <input
            type="date"
            value={data.financialYearEnd}
            onChange={(e) => updateData({ financialYearEnd: e.target.value })}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1.5 text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Books Beginning From</label>
          <input
            type="date"
            value={data.booksBeginningFrom}
            onChange={(e) => updateData({ booksBeginningFrom: e.target.value })}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1.5 text-white focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-slate-300 font-semibold mb-1">ICAI Non-Corporate Classification Level</label>
        <select
          value={data.icaiLevel}
          onChange={(e) => updateData({ icaiLevel: e.target.value as any })}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
        >
          <option value="LEVEL_IV">Level IV (Micro Enterprises: Turnover &le; ₹50 Lakhs, Borrowings &le; ₹10 Lakhs)</option>
          <option value="LEVEL_III">Level III (Small Enterprises: Turnover &le; ₹50 Crores, Borrowings &le; ₹10 Crores)</option>
          <option value="LEVEL_II">Level II (Medium Enterprises: Turnover &le; ₹250 Crores, Borrowings &le; ₹50 Crores)</option>
          <option value="LEVEL_I">Level I (Large / Listed / Banks / Financial Institutions)</option>
        </select>
      </div>

      {showErrors && data.financialYearEnd <= data.financialYearStart && (
        <p role="alert" className="text-xs text-rose-300">
          The financial year must end after it starts.
        </p>
      )}
      {showErrors && data.booksBeginningFrom > data.financialYearEnd && (
        <p role="alert" className="text-xs text-rose-300">
          Books cannot begin after the financial year ends.
        </p>
      )}
    </div>
  );
};

export const StepReview: React.FC<StepProps & { partnerRecords?: boolean }> = ({ data, partnerRecords }) => {
  return (
    <div className="space-y-3 text-xs">
      <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 6: Review & Finalize</div>
      <div className="bg-[#0B1A2C] border border-[#1C3E60] rounded-xl p-3.5 space-y-2">
        <div className="flex items-center justify-between pb-2 border-b border-[#1C3E60]">
          <span className="text-sm font-bold text-white">{data.companyName}</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#183C66] text-amber-300 border border-[#2C4F76]">
            {data.entityType}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-slate-300">
          <div><span className="text-slate-400">Industry:</span> {data.industryKey}</div>
          <div><span className="text-slate-400">Basis:</span> {data.accountingBasis}</div>
          <div><span className="text-slate-400">State:</span> {data.state} ({data.stateCode})</div>
          <div><span className="text-slate-400">GSTIN:</span> {data.gstin || 'None'}</div>
          <div><span className="text-slate-400">Financial Year:</span> {data.financialYearStart} to {data.financialYearEnd}</div>
          <div><span className="text-slate-400">Modules:</span> {data.selectedFeatures.length} enabled</div>
        </div>
        {partnerRecords ? (
          <div className="pt-2 border-t border-[#1C3E60] text-slate-300">
            <span className="text-slate-400">Partners:</span>{' '}
            {data.partners.map((p) => `${p.name} (${p.sharePercent}%)`).join(', ')}
          </div>
        ) : (
          <div className="pt-2 border-t border-[#1C3E60] text-slate-300">
            <span className="text-slate-400">Owner:</span> {data.proprietorName || 'Proprietor'}
          </div>
        )}
      </div>
      <div className="text-xs text-success bg-app p-2 rounded border border-success">
        The company is created in one step: groups, starter ledgers and the statement format
        either all succeed or nothing is left behind.
      </div>
    </div>
  );
};
