import React from 'react';
import { useTranslation } from '../../i18n/LanguageContext';
import { NumericTextInput } from '../common/inputs';

interface LedgerExtendedFieldsProps {
  localName?: string;
  setLocalName?: (val: string) => void;
  alias: string;
  setAlias: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
  city?: string;
  setCity?: (val: string) => void;
  pinCode?: string;
  setPinCode?: (val: string) => void;
  address: string;
  setAddress: (val: string) => void;
  creditPeriodDays: string;
  setCreditPeriodDays: (val: string) => void;
  creditLimitRupees: string;
  setCreditLimitRupees: (val: string) => void;
  bankAccountNo: string;
  setBankAccountNo: (val: string) => void;
  bankIfsc: string;
  setBankIfsc: (val: string) => void;
  bankName: string;
  setBankName: (val: string) => void;
  bankBranch: string;
  setBankBranch: (val: string) => void;
  showBankDetails?: boolean;
}

export const LedgerExtendedFields: React.FC<LedgerExtendedFieldsProps> = ({
  localName = '',
  setLocalName,
  alias,
  setAlias,
  phone,
  setPhone,
  email,
  setEmail,
  city = '',
  setCity,
  pinCode = '',
  setPinCode,
  address,
  setAddress,
  creditPeriodDays,
  setCreditPeriodDays,
  creditLimitRupees,
  setCreditLimitRupees,
  bankAccountNo,
  setBankAccountNo,
  bankIfsc,
  setBankIfsc,
  bankName,
  setBankName,
  bankBranch,
  setBankBranch,
  showBankDetails = true
}) => {
  const { tr } = useTranslation();
  return (
    <div className="space-y-3 pt-1 border-t border-line">
      {setLocalName && (
        <div>
          <label className="block text-fg-muted font-semibold mb-1">{tr('Local Script Name (Optional)')}</label>
          <input
            type="text"
            value={localName}
            onChange={(e) => setLocalName(e.target.value)}
            placeholder={tr('e.g. ಕಾವೇರಿ ಏಜೆನ್ಸೀಸ್ / हिंदी नाम')}
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none focus:border-accent"
          />
        </div>
      )}
      {/* Contact & Alias */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-fg-muted font-semibold mb-1">{tr('Alias / Code')}</label>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="e.g. CUST-001"
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg font-mono focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-fg-muted font-semibold mb-1">Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 9876543210"
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-fg-muted font-semibold mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="accounts@example.com"
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none"
          />
        </div>
      </div>

      {/* City & 6-Digit PIN (e-Invoice Loc & Pin) */}
      {(setCity || setPinCode) && (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-fg-muted font-semibold mb-1">{tr('City / Location')}</label>
            <input
              type="text"
              maxLength={50}
              value={city}
              onChange={(e) => setCity?.(e.target.value)}
              placeholder="e.g. Bengaluru"
              className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-fg-muted font-semibold mb-1">{tr('6-Digit PIN Code')}</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinCode}
              onChange={(e) => setPinCode?.(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="e.g. 560003"
              className="w-full bg-app border border-line rounded px-2.5 py-1 font-mono text-fg focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* Address */}
      <div>
        <label className="block text-fg-muted font-semibold mb-1">Address</label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Building, Street, City, Pincode"
          className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg focus:outline-none"
        />
      </div>

      {/* Credit terms */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-fg-muted font-semibold mb-1">Default Credit Period (Days)</label>
          <NumericTextInput
            allowDecimal={false}
            value={creditPeriodDays}
            onChange={(e) => setCreditPeriodDays(e.target.value)}
            placeholder="e.g. 30"
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg font-mono focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-fg-muted font-semibold mb-1">Credit Limit (₹)</label>
          <NumericTextInput
            maxDecimals={2}
            value={creditLimitRupees}
            onChange={(e) => setCreditLimitRupees(e.target.value)}
            placeholder="e.g. 500000"
            className="w-full bg-app border border-line rounded px-2.5 py-1 text-fg font-mono focus:outline-none"
          />
        </div>
      </div>

      {/* Banking details */}
      {showBankDetails && (
        <div className="bg-app p-2.5 rounded border border-line space-y-2">
          <div className="text-xs font-mono font-bold uppercase text-accent">
            Bank Account Coordinates
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted text-xs mb-0.5">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. HDFC Bank"
                className="w-full bg-app border border-line rounded px-2 py-1 text-fg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-0.5">Account Number</label>
              <input
                type="text"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                placeholder="e.g. 5010023456789"
                className="w-full bg-app border border-line rounded px-2 py-1 text-fg font-mono focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-fg-muted text-xs mb-0.5">IFSC Code</label>
              <input
                type="text"
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                placeholder="HDFC0001234"
                className="w-full bg-app border border-line rounded px-2 py-1 text-fg font-mono uppercase focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-0.5">Branch</label>
              <input
                type="text"
                value={bankBranch}
                onChange={(e) => setBankBranch(e.target.value)}
                placeholder="e.g. Fort, Mumbai"
                className="w-full bg-app border border-line rounded px-2 py-1 text-fg focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
