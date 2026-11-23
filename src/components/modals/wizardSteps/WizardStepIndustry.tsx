import React, { useState, useEffect } from 'react';
import { WizardData } from './WizardSteps';
import { fetchIndustryManifests, IndustryManifest } from '../../../services/featureService';
import { Briefcase, Check } from 'lucide-react';
import { isIndustryEnabled } from '../../../config/releaseScope';

interface StepProps {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
}

export const StepIndustry: React.FC<StepProps> = ({ data, updateData }) => {
  const [manifests, setManifests] = useState<Record<string, IndustryManifest>>({});

  useEffect(() => {
    fetchIndustryManifests().then((m) => {
      // Only the industry packs released for v1.0 are offered.
      const released = Object.fromEntries(
        Object.entries(m).filter(([key]) => isIndustryEnabled(key))
      );
      setManifests(released);
      const list = Object.values(released);
      const matching = list.filter((item) => item.entity.includes(data.entityType as any));
      const currentExists = data.industryKey && released[data.industryKey];
      if (!currentExists) {
        const defaultManifest = matching[0] || list[0];
        if (defaultManifest) {
          updateData({
            industryKey: defaultManifest.key,
            accountingBasis: defaultManifest.defaults.accounting_basis,
            selectedFeatures: defaultManifest.features
          });
        }
      }
    });
  }, [data.entityType]);

  const allList = Object.values(manifests);
  const filteredList = allList.filter(
    (m) => m.entity.includes(data.entityType as any) || m.key === data.industryKey
  );

  const handleSelectIndustry = (m: IndustryManifest) => {
    updateData({
      industryKey: m.key,
      accountingBasis: m.defaults.accounting_basis,
      selectedFeatures: m.features
    });
  };

  return (
    <div className="space-y-4 text-xs font-sans">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-mono text-amber-300 font-bold uppercase">
            Step 2: Select Industry & Business Nature
          </div>
          <p className="text-xs text-slate-400">
            Picks the ideal Chart of Accounts pack, default vouchers, reports, and tax calendar.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          Industry packs available in this release: {allList.length}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
        {filteredList.map((m) => {
          const isSelected = data.industryKey === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => handleSelectIndustry(m)}
              className={`p-3 text-left rounded-lg border transition ${
                isSelected
                  ? 'bg-[#183C66] border-[#F7B500] text-white shadow-md'
                  : 'bg-[#0B1A2C] border-[#1C3E60] hover:border-[#2C4F76] text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-xs flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-[#F7B500]" />
                  {m.label}
                </span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#F7B500]" />}
              </div>
              <div className="text-xs text-slate-400 line-clamp-1">
                Pack: {m.coaPack.replace('coa/', '')} • Default: {m.defaults.accounting_basis}
              </div>
              <div className="text-[9px] font-mono text-amber-400/80 mt-1">
                {m.features.length} modules • {m.voucherTypes.length} voucher types
              </div>
            </button>
          );
        })}
      </div>

      {/* Step 3: Accounting Basis embedded or toggleable */}
      <div className="bg-[#0B1A2C] border border-[#1C3E60] rounded-lg p-3 space-y-2">
        <label className="block text-slate-300 font-semibold text-xs">
          Accounting Basis (Defaults to industry standard)
        </label>
        <div className="grid grid-cols-3 gap-2">
          {(['accrual', 'cash', 'mixed'] as const).map((basis) => (
            <button
              key={basis}
              type="button"
              onClick={() => updateData({ accountingBasis: basis })}
              className={`py-1.5 px-2 rounded text-xs font-mono font-bold capitalize border transition ${
                data.accountingBasis === basis
                  ? 'bg-[#1B3A5B] border-[#F7B500] text-white'
                  : 'bg-[#0E2238] border-[#1C3E60] text-slate-400 hover:text-white'
              }`}
            >
              {basis} Basis
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
