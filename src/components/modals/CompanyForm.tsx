import React, { useState } from 'react';
import { Company, INDIAN_STATES } from '../../types';
import { generateId } from '../../utils/formatters';
import { Check } from 'lucide-react';
import { CompanySecurityBox } from './CompanySecurityBox';
import { appAlert } from '../../utils/appDialog';
import { validateGstinAndStateMatch, validateIndianPinCode } from '../../shared/pinCodeValidator';

interface CompanyFormProps {
  initialCompany: Company | null;
  isCreatingNew: boolean;
  onSave: (comp: Company) => Promise<void>;
  onCancel: () => void;
}

export const CompanyForm: React.FC<CompanyFormProps> = ({
  initialCompany,
  isCreatingNew,
  onSave,
  onCancel
}) => {
  const [name, setName] = useState(isCreatingNew ? '' : (initialCompany?.name || ''));
  const [tradeName, setTradeName] = useState(isCreatingNew ? '' : (initialCompany?.tradeName || ''));
  const [gstin, setGstin] = useState(isCreatingNew ? '' : (initialCompany?.gstin || ''));
  const [state, setState] = useState(isCreatingNew ? 'Maharashtra' : (initialCompany?.state || 'Maharashtra'));
  const [stateCode, setStateCode] = useState(isCreatingNew ? '27' : (initialCompany?.stateCode || '27'));
  const [city, setCity] = useState(isCreatingNew ? '' : (initialCompany?.city || ''));
  const [pinCode, setPinCode] = useState(isCreatingNew ? '' : (initialCompany?.pinCode || ''));
  const [address, setAddress] = useState(isCreatingNew ? '' : (initialCompany?.address || ''));
  const [phone, setPhone] = useState(isCreatingNew ? '' : (initialCompany?.phone || ''));
  const [email, setEmail] = useState(isCreatingNew ? '' : (initialCompany?.email || ''));
  const [bankName, setBankName] = useState(isCreatingNew ? '' : (initialCompany?.bankName || ''));
  const [bankAccount, setBankAccount] = useState(isCreatingNew ? '' : (initialCompany?.bankAccountNumber || ''));
  const [bankIfsc, setBankIfsc] = useState(isCreatingNew ? '' : (initialCompany?.bankIfsc || ''));

  const handleStateChange = (selectedStateName: string) => {
    setState(selectedStateName);
    const found = INDIAN_STATES.find(s => s.name === selectedStateName);
    if (found) {
      setStateCode(found.code);
    }
  };

  const handleGstinChange = (val: string) => {
    const clean = val.toUpperCase().trim();
    setGstin(clean);
    if (clean.length >= 2) {
      const code = clean.substring(0, 2);
      const found = INDIAN_STATES.find(s => s.code === code);
      if (found) {
        setState(found.name);
        setStateCode(found.code);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      await appAlert('Company Name is required', 'Validation Error');
      return;
    }
    const gstCheck = validateGstinAndStateMatch(gstin, stateCode);
    if (!gstCheck.valid) {
      await appAlert(gstCheck.error || 'Invalid GSTIN or State mismatch.', 'Validation Error');
      return;
    }
    if (pinCode.trim()) {
      const pinCheck = validateIndianPinCode(pinCode, stateCode);
      if (!pinCheck.valid) {
        await appAlert(pinCheck.error || 'Invalid 6-digit PIN code.', 'Validation Error');
        return;
      }
    }

    const companyToSave: Company = {
      id: isCreatingNew ? generateId('comp') : (initialCompany?.id || generateId('comp')),
      name: name.trim(),
      tradeName: tradeName.trim() || undefined,
      gstin: gstin.trim(),
      state,
      stateCode,
      city: city.trim() || undefined,
      pinCode: pinCode.trim() || undefined,
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      financialYearStart: initialCompany?.financialYearStart || '2024-04-01',
      financialYearEnd: initialCompany?.financialYearEnd || '2025-03-31',
      booksBeginningFrom: initialCompany?.booksBeginningFrom || '2024-04-01',
      baseCurrencySymbol: '₹',
      panNumber: gstin.length >= 12 ? gstin.substring(2, 12) : 'AABCA1234F',
      bankName: bankName.trim() || undefined,
      bankAccountNumber: bankAccount.trim() || undefined,
      bankIfsc: bankIfsc.trim() || undefined
    };

    await onSave(companyToSave);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-bold uppercase text-accent font-mono mb-1">
          Company Legal Name *
        </label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Apex Infotech Solutions Pvt Ltd"
          className="w-full bg-app border border-line focus:border-accent rounded px-3 py-2 text-sm text-fg focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            Trade Name / Brand
          </label>
          <input
            type="text"
            value={tradeName}
            onChange={(e) => setTradeName(e.target.value)}
            placeholder="e.g. Apex Store"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            Company GSTIN
          </label>
          <input
            type="text"
            maxLength={15}
            value={gstin}
            onChange={(e) => handleGstinChange(e.target.value)}
            placeholder="27AABCA1234F1Z5"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs font-mono text-fg focus:outline-none uppercase"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            Home State
          </label>
          <select
            value={state}
            onChange={(e) => handleStateChange(e.target.value)}
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>
                {s.code} - {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            Phone Number
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            City / Location (e-Invoice Loc)
          </label>
          <input
            type="text"
            maxLength={50}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="e.g. Bengaluru"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-fg-muted mb-1">
            6-Digit PIN Code (e-Invoice Pin)
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="e.g. 560102"
            className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs font-mono text-fg focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-fg-muted mb-1">
          Registered Address
        </label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Building, Street, Area, City, Pin"
          className="w-full bg-app border border-line rounded px-3 py-1.5 text-xs text-fg focus:outline-none"
        />
      </div>

      <div className="border-t border-line pt-3">
        <span className="text-xs font-mono font-bold text-accent uppercase block mb-2">
          Bank Account for Invoice Print
        </span>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="text"
            placeholder="Bank Name"
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 text-xs text-fg focus:outline-none"
          />
          <input
            type="text"
            placeholder="Account No."
            value={bankAccount}
            onChange={(e) => setBankAccount(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 text-xs font-mono text-fg focus:outline-none"
          />
          <input
            type="text"
            placeholder="IFSC Code"
            value={bankIfsc}
            onChange={(e) => setBankIfsc(e.target.value)}
            className="bg-app border border-line rounded px-2 py-1.5 text-xs font-mono text-fg focus:outline-none uppercase"
          />
        </div>
      </div>

      {!isCreatingNew && <CompanySecurityBox filePath={initialCompany?.filePath} />}

      <div className="flex justify-end space-x-2 pt-3 border-t border-line">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-surface hover:bg-surface text-fg-muted text-xs font-semibold"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-surface hover:bg-surface text-fg text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Company Profile</span>
        </button>
      </div>
    </form>
  );
};
