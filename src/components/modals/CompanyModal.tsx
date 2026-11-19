import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Company, INDIAN_STATES } from '../../types';
import { generateId } from '../../utils/formatters';
import { Building2, Plus, Check, X, Edit2 } from 'lucide-react';

export const CompanyModal: React.FC = () => {
  const { 
    isCompanyModalOpen, 
    setIsCompanyModalOpen, 
    activeCompany, 
    data, 
    switchCompany, 
    saveCompany 
  } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);

  // Form state
  const [name, setName] = useState(activeCompany?.name || '');
  const [tradeName, setTradeName] = useState(activeCompany?.tradeName || '');
  const [gstin, setGstin] = useState(activeCompany?.gstin || '');
  const [state, setState] = useState(activeCompany?.state || 'Maharashtra');
  const [stateCode, setStateCode] = useState(activeCompany?.stateCode || '27');
  const [address, setAddress] = useState(activeCompany?.address || '');
  const [phone, setPhone] = useState(activeCompany?.phone || '');
  const [email, setEmail] = useState(activeCompany?.email || '');
  const [bankName, setBankName] = useState(activeCompany?.bankName || '');
  const [bankAccount, setBankAccount] = useState(activeCompany?.bankAccountNumber || '');
  const [bankIfsc, setBankIfsc] = useState(activeCompany?.bankIfsc || '');

  if (!isCompanyModalOpen) return null;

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('Company Name is required');
      return;
    }

    const companyToSave: Company = {
      id: isCreatingNew ? generateId('comp') : (activeCompany?.id || generateId('comp')),
      name: name.trim(),
      tradeName: tradeName.trim() || undefined,
      gstin: gstin.trim(),
      state,
      stateCode,
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      financialYearStart: activeCompany?.financialYearStart || '2024-04-01',
      financialYearEnd: activeCompany?.financialYearEnd || '2025-03-31',
      booksBeginningFrom: activeCompany?.booksBeginningFrom || '2024-04-01',
      baseCurrencySymbol: '₹',
      panNumber: gstin.length >= 12 ? gstin.substring(2, 12) : 'AABCA1234F',
      bankName: bankName.trim() || undefined,
      bankAccountNumber: bankAccount.trim() || undefined,
      bankIfsc: bankIfsc.trim() || undefined
    };

    await saveCompany(companyToSave);
    setIsEditing(false);
    setIsCreatingNew(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col text-slate-100">
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-[#F7B500]" />
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Company Management & Profile
            </h2>
          </div>
          <button
            onClick={() => setIsCompanyModalOpen(false)}
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {!isEditing && !isCreatingNew ? (
            <div className="space-y-4">
              {/* Companies list */}
              <div>
                <label className="block text-xs font-mono font-bold uppercase text-amber-300 mb-2">
                  Select Active Company
                </label>
                <div className="space-y-2">
                  {data?.companies.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => switchCompany(c.id)}
                      className={`p-3 rounded-lg border cursor-pointer flex items-center justify-between transition ${
                        c.id === activeCompany?.id
                          ? 'bg-[#1C3E60] border-[#F7B500] text-white shadow'
                          : 'bg-[#0B1A2C] border-[#203F64] text-slate-300 hover:bg-[#132A44]'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-sm flex items-center gap-2">
                          <span>{c.name}</span>
                          {c.id === activeCompany?.id && (
                            <span className="text-[10px] bg-[#107C41] text-emerald-100 px-1.5 py-0.2 rounded font-mono font-semibold">
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          GSTIN: <span className="font-mono text-slate-200">{c.gstin}</span> • State: {c.state} ({c.stateCode})
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setName(c.name);
                          setTradeName(c.tradeName || '');
                          setGstin(c.gstin);
                          setState(c.state);
                          setStateCode(c.stateCode);
                          setAddress(c.address);
                          setPhone(c.phone);
                          setEmail(c.email);
                          setBankName(c.bankName || '');
                          setBankAccount(c.bankAccountNumber || '');
                          setBankIfsc(c.bankIfsc || '');
                          setIsEditing(true);
                        }}
                        className="p-1.5 rounded bg-[#132C4A] hover:bg-[#1B3E68] text-amber-300"
                        title="Edit Company Details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => {
                    setName('');
                    setTradeName('');
                    setGstin('');
                    setState('Maharashtra');
                    setStateCode('27');
                    setAddress('');
                    setPhone('');
                    setEmail('');
                    setBankName('');
                    setBankAccount('');
                    setBankIfsc('');
                    setIsCreatingNew(true);
                  }}
                  className="px-4 py-2 rounded bg-[#1B3A5B] hover:bg-[#254F7C] text-amber-300 text-xs font-bold flex items-center space-x-1.5 border border-[#2C4F76]"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Create New Company</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">Company Legal Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Trade Name / Brand</label>
                <input
                  type="text"
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                  className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Company GSTIN</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => handleGstinChange(e.target.value)}
                    className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 font-mono text-white focus:outline-none uppercase"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">State & State Code</label>
                  <select
                    value={state}
                    onChange={(e) => handleStateChange(e.target.value)}
                    className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                  >
                    {INDIAN_STATES.map((s) => (
                      <option key={s.code} value={s.name}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Registered Address</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#0A1828] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#1C3E60]">
                <h4 className="font-bold text-amber-300 mb-2">Bank Details for Invoices</h4>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-400 text-[10px] mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. HDFC Bank"
                      className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-[10px] mb-1">Account Number</label>
                    <input
                      type="text"
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                      placeholder="502000..."
                      className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-[10px] mb-1">IFSC Code</label>
                    <input
                      type="text"
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value)}
                      placeholder="HDFC0000128"
                      className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 font-mono text-white uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-[#1C3E60]">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setIsCreatingNew(false);
                  }}
                  className="px-4 py-2 rounded bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white font-bold flex items-center space-x-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Profile</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
