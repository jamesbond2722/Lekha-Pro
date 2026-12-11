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
  saveFolder: string;
  enablePassword: boolean;
  companyUsername: string;
  companyPassword: string;
  confirmPassword: string;
  passwordHint: string;
  openImporterAfterCreate?: boolean;
}

export interface StepProps {
  data: WizardData;
  updateData: (fields: Partial<WizardData>) => void;
  /** True once Next was pressed, so the messages below the fields can appear. */
  showErrors?: boolean;
}

export const StepBusiness: React.FC<StepProps> = ({ data, updateData }) => {
  const bTypes = [
    { type: 'TRADING', label: 'Trading / Wholesale', desc: 'Buys and sells goods with inventory tracking and Cost of Goods Sold' },
    { type: 'MANUFACTURING', label: 'Manufacturing', desc: 'Raw materials, work-in-progress and finished goods production' },
    { type: 'SERVICE', label: 'Service Business', desc: 'Pure services, consultancies, no stock or purchase account seeding' },
    { type: 'RETAIL', label: 'Retail Store', desc: 'Counter sales, fast billing and stock-in-hand valuation' }
  ];

  return (
    <div className="space-y-3">
      <div className="text-xs font-mono text-accent font-bold uppercase mb-2">Business Type</div>
      <div className="grid grid-cols-2 gap-2.5">
        {bTypes.map((b) => (
          <button
            key={b.type}
            type="button"
            onClick={() => updateData({ businessType: b.type as any })}
            className={`p-3 text-left rounded-lg border transition ${
              data.businessType === b.type
                ? 'bg-surface border-accent text-fg shadow-md'
                : 'bg-app border-line hover:border-line text-fg'
            }`}
          >
            <div className="font-bold text-sm mb-1">{b.label}</div>
            <p className="text-xs leading-tight text-fg-muted">{b.desc}</p>
          </button>
        ))}
      </div>
    </div>
  );
};

export const StepGstAndAddress: React.FC<StepProps> = ({ data, updateData, showErrors }) => {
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

  const nameError = showErrors && !data.companyName.trim();
  const gstinError = showErrors && Boolean(data.gstin) && data.gstin.trim().length !== 15;

  return (
    <div className="space-y-3 text-xs">
      <div>
        <label className="block text-fg-secondary font-semibold mb-1" htmlFor="wizard-company-name">
          Company legal name *
        </label>
        <input
          id="wizard-company-name"
          type="text"
          required
          autoFocus
          value={data.companyName}
          onChange={(e) => updateData({ companyName: e.target.value })}
          placeholder="For example, Apex Traders"
          aria-invalid={nameError}
          className={`w-full bg-app border rounded px-3 py-1.5 text-fg ${
            nameError ? 'border-danger' : 'border-line'
          }`}
        />
        {nameError && <p role="alert" className="text-danger mt-1">Type the company name.</p>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">GST scheme</label>
          <select
            value={data.gstScheme}
            onChange={(e) => updateData({ gstScheme: e.target.value as any })}
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-fg"
          >
            <option value="REGULAR">Regular taxpayer (detailed GST)</option>
            <option value="COMPOSITION">Composition scheme</option>
            <option value="UNREGISTERED">Not registered</option>
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">GSTIN</label>
          <input
            type="text"
            maxLength={15}
            value={data.gstin}
            onChange={(e) => handleGstin(e.target.value)}
            placeholder="15 characters, if registered"
            aria-invalid={gstinError}
            className={`w-full bg-app border rounded px-3 py-1.5 font-mono text-fg uppercase ${
              gstinError ? 'border-danger' : 'border-line'
            }`}
          />
          {gstinError && (
            <p role="alert" className="text-danger mt-1">
              A GSTIN has exactly 15 characters, or leave it empty.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">State</label>
          <select
            value={data.state}
            onChange={(e) => {
              const f = INDIAN_STATES.find((s) => s.name === e.target.value);
              updateData({ state: e.target.value, stateCode: f?.code || '27' });
            }}
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-fg"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>
                {s.code} - {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-fg-secondary font-semibold mb-1">Phone</label>
          <input
            type="text"
            value={data.phone}
            onChange={(e) => updateData({ phone: e.target.value })}
            placeholder="+91 98765 43210"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-fg"
          />
        </div>
      </div>
    </div>
  );
};
