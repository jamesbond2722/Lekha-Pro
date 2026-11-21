import React from 'react';
import { INDIAN_STATES } from '../../../types';

export interface WizardPartner {
  name: string;
  pan: string;
  sharePercent: number; // e.g. 50
  capitalRupees: number;
  interestPercent: number;
  remunerationTerms: string;
}

export type WizardEntityType =
  | 'PROPRIETORSHIP'
  | 'PARTNERSHIP'
  | 'LLP'
  | 'HUF'
  | 'INDIVIDUAL_PROFESSIONAL'
  | 'CHARITABLE_TRUST'
  | 'EDU_TRUST'
  | 'SECTION_8'
  | 'COOP_SOCIETY'
  | 'HOUSING_SOCIETY'
  | 'PVT_LTD'
  | 'AOP_BOI';

export interface WizardData {
  companyName: string;
  tradeName: string;
  entityType: WizardEntityType;
  industryKey: string;
  accountingBasis: 'accrual' | 'cash' | 'mixed';
  selectedFeatures: string[];
  businessType: 'TRADING' | 'MANUFACTURING' | 'SERVICE' | 'RETAIL';
  gstScheme: 'REGULAR' | 'COMPOSITION' | 'UNREGISTERED';
  gstin: string;
  pan: string;
  tan: string;
  state: string;
  stateCode: string;
  address: string;
  phone: string;
  email: string;
  proprietorName: string;
  partners: WizardPartner[];
  financialYearStart: string;
  financialYearEnd: string;
  booksBeginningFrom: string;
  icaiLevel: 'LEVEL_I' | 'LEVEL_II' | 'LEVEL_III' | 'LEVEL_IV';
}

interface StepProps {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
}

export const StepEntity: React.FC<StepProps> = ({ data, updateData }) => {
  const entities = [
    { type: 'PROPRIETORSHIP', label: 'Proprietorship', available: true, desc: 'Single owner business with ICAI reporting' },
    { type: 'PARTNERSHIP', label: 'Partnership Firm', available: true, desc: 'Two or more partners with capital note & profit sharing' },
    { type: 'LLP', label: 'LLP (Limited Liability Partnership)', available: true, desc: 'Partners contribution & ICAI LLP formats' },
    { type: 'HUF', label: 'Hindu Undivided Family (HUF)', available: true, desc: 'Karta capital & Coparceners drawings accounts' },
    { type: 'INDIVIDUAL_PROFESSIONAL', label: 'Individual Professional', available: true, desc: 'Doctors, Lawyers, CAs, Consultants' },
    { type: 'CHARITABLE_TRUST', label: 'Charitable Trust / NGO', available: true, desc: 'Corpus fund, 80G donations & I&E accounts' },
    { type: 'EDU_TRUST', label: 'Educational Trust / School', available: true, desc: 'Student fees, DCB & Institutional funds' },
    { type: 'SECTION_8', label: 'Section 8 Company', available: true, desc: 'Non-profit corporate entity & project grants' },
    { type: 'COOP_SOCIETY', label: 'Co-operative Society', available: true, desc: 'Members capital, reserve fund & statutory audits' },
    { type: 'HOUSING_SOCIETY', label: 'Housing Society / RWA', available: true, desc: 'Maintenance billing, sinking fund & member dues' },
    { type: 'PVT_LTD', label: 'Private Limited Company', available: true, desc: 'Share capital, directors & Schedule III accounts' },
    { type: 'AOP_BOI', label: 'AOP / BOI', available: true, desc: 'Association of Persons / Body of Individuals' }
  ];

  return (
    <div className="space-y-3">
      <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 1: Select Type of Entity</div>
      <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
        {entities.map((e) => (
          <button
            key={e.type}
            type="button"
            disabled={!e.available}
            onClick={() => updateData({ entityType: e.type as any })}
            className={`p-2.5 text-left rounded-lg border transition ${
              data.entityType === e.type
                ? 'bg-[#183C66] border-[#F7B500] text-white shadow-md'
                : 'bg-[#0B1A2C] border-[#1C3E60] hover:border-[#2C4F76] text-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-xs">{e.label}</span>
            </div>
            <p className="text-[10px] leading-tight text-slate-400">{e.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export const StepBusiness: React.FC<StepProps> = ({ data, updateData }) => {
  const bTypes = [
    { type: 'TRADING', label: 'Trading / Wholesale', desc: 'Buys and sells goods with inventory tracking and Cost of Goods Sold' },
    { type: 'MANUFACTURING', label: 'Manufacturing', desc: 'Raw materials, work-in-progress and finished goods production' },
    { type: 'SERVICE', label: 'Service Business', desc: 'Pure services, consultancies, no stock or purchase account seeding' },
    { type: 'RETAIL', label: 'Retail Store', desc: 'Counter sales, fast billing and stock-in-hand valuation' }
  ];

  return (
    <div className="space-y-3">
      <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 2: Business Type</div>
      <div className="grid grid-cols-2 gap-2.5">
        {bTypes.map((b) => (
          <button
            key={b.type}
            type="button"
            onClick={() => updateData({ businessType: b.type as any })}
            className={`p-3 text-left rounded-lg border transition ${
              data.businessType === b.type
                ? 'bg-[#183C66] border-[#F7B500] text-white shadow-md'
                : 'bg-[#0B1A2C] border-[#1C3E60] hover:border-[#2C4F76] text-slate-200'
            }`}
          >
            <div className="font-bold text-sm mb-1">{b.label}</div>
            <p className="text-[11px] leading-tight text-slate-400">{b.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export const StepGstAndAddress: React.FC<StepProps> = ({ data, updateData }) => {
  const handleGstin = (val: string) => {
    const clean = val.toUpperCase().trim();
    const patch: Partial<WizardData> = { gstin: clean };
    if (clean.length >= 2) {
      const code = clean.substring(0, 2);
      const found = INDIAN_STATES.find((s) => s.code === code);
      if (found) {
        patch.state = found.name;
        patch.stateCode = found.code;
      }
    }
    updateData(patch);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="text-xs font-mono text-amber-300 font-bold uppercase mb-2">Step 3: Company Name & Tax Details</div>
      <div>
        <label className="block text-slate-300 font-semibold mb-1">Company Legal Name *</label>
        <input
          type="text"
          required
          value={data.companyName}
          onChange={(e) => updateData({ companyName: e.target.value })}
          placeholder="e.g. Apex Traders"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none focus:border-[#F7B500]"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">GST Scheme</label>
          <select
            value={data.gstScheme}
            onChange={(e) => updateData({ gstScheme: e.target.value as any })}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
          >
            <option value="REGULAR">Regular Taxpayer (Detailed GST)</option>
            <option value="COMPOSITION">Composition Scheme</option>
            <option value="UNREGISTERED">Unregistered / Exempt</option>
          </select>
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">GSTIN</label>
          <input
            type="text"
            maxLength={15}
            value={data.gstin}
            onChange={(e) => handleGstin(e.target.value)}
            placeholder="27AABCA1234F1Z5"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 font-mono text-white focus:outline-none uppercase"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">State</label>
          <select
            value={data.state}
            onChange={(e) => {
              const f = INDIAN_STATES.find((s) => s.name === e.target.value);
              updateData({ state: e.target.value, stateCode: f?.code || '27' });
            }}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>{s.code} - {s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Phone</label>
          <input
            type="text"
            value={data.phone}
            onChange={(e) => updateData({ phone: e.target.value })}
            placeholder="+91 98765 43210"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
