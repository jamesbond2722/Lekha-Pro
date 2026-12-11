import React from 'react';
import { Building2 } from 'lucide-react';
import { useEntityRegistry } from '../modals/wizardSteps/useEntityRegistry';
import type { Company } from '../../types';

interface Props {
  tradeName: string; setTradeName: (v: string) => void;
  entityType: Company['entityType']; setEntityType: (v: Company['entityType']) => void;
  industry: string; setIndustry: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  state: string; setState: (v: string) => void;
  pinCode: string; setPinCode: (v: string) => void;
  phone: string; setPhone: (v: string) => void;
  email: string; setEmail: (v: string) => void;
}

export const OnboardingProfileSection: React.FC<Props> = ({
  tradeName, setTradeName, entityType, setEntityType, industry, setIndustry,
  address, setAddress, state, setState, pinCode, setPinCode, phone, setPhone, email, setEmail
}) => {
  const { registry } = useEntityRegistry();
  const entityOptions = registry
    ? Object.values(registry).map((e) => ({ id: e.id, label: e.label }))
    : [
        { id: 'PROPRIETORSHIP', label: 'Proprietorship' },
        { id: 'HUF', label: 'Hindu Undivided Family (HUF)' },
        { id: 'PARTNERSHIP', label: 'Partnership Firm' },
        { id: 'LLP', label: 'Limited Liability Partnership (LLP)' },
        { id: 'PVT_LTD', label: 'Private Limited Company' },
        { id: 'PUBLIC_LTD', label: 'Public Limited Company' },
        { id: 'TRUST', label: 'Trust / Society / NGO' }
      ];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 font-bold text-accent uppercase tracking-wider text-[11px]">
        <Building2 className="w-3.5 h-3.5" />
        <span>1. Type of Person, Industry &amp; Address</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">Clean Print Business Name</label>
          <input type="text" aria-label="Clean Print Business Name" value={tradeName} onChange={(e) => setTradeName(e.target.value)}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">Type of Person / Entity</label>
          <select aria-label="Organisation Type" value={entityType} onChange={(e) => setEntityType(e.target.value as Company['entityType'])}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent">
            {entityOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">Industry / Nature of Business</label>
          <select aria-label="Industry Type" value={industry} onChange={(e) => setIndustry(e.target.value)}
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent">
            <option value="trading">Wholesale / Retail Trading</option>
            <option value="manufacturing">Manufacturing</option>
            <option value="services">Professional / IT Services</option>
            <option value="contractor">Contractor / Works</option>
            <option value="commission">Commission / Agency</option>
            <option value="trust">Educational Trust / NGO</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block font-semibold text-fg-secondary mb-1">Registered Address (for Invoices)</label>
          <input type="text" aria-label="Registered Address" value={address} onChange={(e) => setAddress(e.target.value)}
            placeholder="Shop / Street / Area / City" className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">State &amp; PIN Code</label>
          <div className="grid grid-cols-2 gap-1.5">
            <input type="text" aria-label="State" value={state} onChange={(e) => setState(e.target.value)} placeholder="State"
              className="w-full bg-app border border-line rounded-lg px-2 py-1.5 text-fg focus:outline-none focus:border-accent" />
            <input type="text" aria-label="PIN Code" value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="PIN"
              className="w-full bg-app border border-line rounded-lg px-2 py-1.5 font-mono text-fg focus:outline-none focus:border-accent" />
          </div>
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">Phone / Mobile</label>
          <input type="text" aria-label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..."
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 font-mono text-fg focus:outline-none focus:border-accent" />
        </div>
        <div>
          <label className="block font-semibold text-fg-secondary mb-1">Email</label>
          <input type="email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="accounts@company.in"
            className="w-full bg-app border border-line rounded-lg px-2.5 py-1.5 text-fg focus:outline-none focus:border-accent" />
        </div>
      </div>
    </div>
  );
};
