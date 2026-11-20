import React from 'react';

interface LedgerExtendedFieldsProps {
  alias: string;
  setAlias: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  email: string;
  setEmail: (val: string) => void;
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
  alias,
  setAlias,
  phone,
  setPhone,
  email,
  setEmail,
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
  return (
    <div className="space-y-3 pt-1 border-t border-slate-700/60">
      {/* Contact & Alias */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Alias / Code</label>
          <input
            type="text"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="e.g. CUST-001"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white font-mono focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Phone</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 9876543210"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="accounts@example.com"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Address */}
      <div>
        <label className="block text-slate-300 font-semibold mb-1">Address</label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Building, Street, City, Pincode"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white focus:outline-none"
        />
      </div>

      {/* Credit terms */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Default Credit Period (Days)</label>
          <input
            type="number"
            min="0"
            value={creditPeriodDays}
            onChange={(e) => setCreditPeriodDays(e.target.value)}
            placeholder="e.g. 30"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white font-mono focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Credit Limit (₹)</label>
          <input
            type="number"
            min="0"
            step="1000"
            value={creditLimitRupees}
            onChange={(e) => setCreditLimitRupees(e.target.value)}
            placeholder="e.g. 500000"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2.5 py-1 text-white font-mono focus:outline-none"
          />
        </div>
      </div>

      {/* Banking details */}
      {showBankDetails && (
        <div className="bg-[#0B1A2C] p-2.5 rounded border border-[#2C4F76] space-y-2">
          <div className="text-[10px] font-mono font-bold uppercase text-amber-300">
            Bank Account Coordinates
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-400 text-[11px] mb-0.5">Bank Name</label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. HDFC Bank"
                className="w-full bg-[#071326] border border-slate-700 rounded px-2 py-1 text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] mb-0.5">Account Number</label>
              <input
                type="text"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                placeholder="e.g. 5010023456789"
                className="w-full bg-[#071326] border border-slate-700 rounded px-2 py-1 text-white font-mono focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-400 text-[11px] mb-0.5">IFSC Code</label>
              <input
                type="text"
                value={bankIfsc}
                onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                placeholder="HDFC0001234"
                className="w-full bg-[#071326] border border-slate-700 rounded px-2 py-1 text-white font-mono uppercase focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-[11px] mb-0.5">Branch</label>
              <input
                type="text"
                value={bankBranch}
                onChange={(e) => setBankBranch(e.target.value)}
                placeholder="e.g. Fort, Mumbai"
                className="w-full bg-[#071326] border border-slate-700 rounded px-2 py-1 text-white focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
