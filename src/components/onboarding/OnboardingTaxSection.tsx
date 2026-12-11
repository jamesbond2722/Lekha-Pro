import React from 'react';
import { ShieldAlert } from 'lucide-react';

interface Props {
  gstStatus: 'regular' | 'composition' | 'unregistered';
  setGstStatus: (v: 'regular' | 'composition' | 'unregistered') => void;
  gstin: string; setGstin: (v: string) => void;
  panNumber: string; setPanNumber: (v: string) => void;
  turnoverBand: 'below_1cr' | '1cr_to_10cr' | 'above_10cr';
  setTurnoverBand: (v: 'below_1cr' | '1cr_to_10cr' | 'above_10cr') => void;
  taxAuditPrevYear: boolean; setTaxAuditPrevYear: (v: boolean) => void;
  tanNumber: string; setTanNumber: (v: string) => void;
}

export const OnboardingTaxSection: React.FC<Props> = ({
  gstStatus, setGstStatus, gstin, setGstin, panNumber, setPanNumber,
  turnoverBand, setTurnoverBand, taxAuditPrevYear, setTaxAuditPrevYear, tanNumber, setTanNumber
}) => (
  <div className="space-y-2 pt-3 border-t border-line">
    <div className="flex items-center gap-1.5 font-bold text-accent uppercase tracking-wider text-[11px]">
      <ShieldAlert className="w-3.5 h-3.5" />
      <span>2. GST Registration &amp; Income Tax (TDS / TCS) Applicability</span>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">GST Registration Status</label>
        <select aria-label="GST Registration Status" value={gstStatus} onChange={(e) => setGstStatus(e.target.value as any)}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent">
          <option value="regular">Registered (Regular)</option>
          <option value="composition">Registered (Composition)</option>
          <option value="unregistered">Unregistered (No GSTIN)</option>
        </select>
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">
          {gstStatus === 'unregistered' ? 'GSTIN (Not Required)' : 'GSTIN (15 Digits)'}
        </label>
        <input type="text" aria-label="Company GSTIN" disabled={gstStatus === 'unregistered'}
          value={gstStatus === 'unregistered' ? '' : gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())}
          placeholder={gstStatus === 'unregistered' ? 'Unregistered dealer' : '29ABCDE1234F1Z5'}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg disabled:opacity-50 focus:outline-none focus:border-accent" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Prior-FY Turnover (for TDS/TCS)</label>
        <select aria-label="Prior-FY Turnover Band" value={turnoverBand} onChange={(e) => setTurnoverBand(e.target.value as any)}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent">
          <option value="below_1cr">Up to ₹1 Crore (No 194Q)</option>
          <option value="1cr_to_10cr">₹1 Crore – ₹10 Crore (Tax Audit / TDS)</option>
          <option value="above_10cr">Above ₹10 Crore (194Q Applies)</option>
        </select>
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">PAN Number</label>
        <input type="text" aria-label="PAN Number" value={panNumber} onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
          placeholder="ABCDE1234F" className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg focus:outline-none focus:border-accent" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">TAN Number (If TDS Deductor)</label>
        <input type="text" aria-label="TAN Number" value={tanNumber} onChange={(e) => setTanNumber(e.target.value.toUpperCase())}
          placeholder="BLRA12345B" className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg focus:outline-none focus:border-accent" />
      </div>
      <div>
        <label className="block font-semibold text-fg-secondary mb-1">Audited u/s 44AB Last Year?</label>
        <select
          aria-label="Tax Audit Previous Year"
          value={taxAuditPrevYear ? 'yes' : 'no'}
          onChange={(e) => setTaxAuditPrevYear(e.target.value === 'yes')}
          className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent"
        >
          <option value="no">No (Exempt for Ind/HUF TDS)</option>
          <option value="yes">Yes (Tax Audit Applicable)</option>
        </select>
      </div>
    </div>
  </div>
);
