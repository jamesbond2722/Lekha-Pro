import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, INDIAN_STATES } from '../../types';
import { generateId, rupeesToPaise } from '../../utils/formatters';
import { Check } from 'lucide-react';

interface CreateLedgerFormProps {
  onSuccess?: (createdId: string, createdName: string, type: 'ledger') => void;
  onCancel: () => void;
}

export const CreateLedgerForm: React.FC<CreateLedgerFormProps> = ({ onSuccess, onCancel }) => {
  const { activeCompany, groups, saveLedger } = useApp();

  const [ledgerName, setLedgerName] = useState('');
  const [groupId, setGroupId] = useState(groups[0]?.id || 'grp_sundry_debtors');
  const [opBalRupees, setOpBalRupees] = useState('');
  const [opBalType, setOpBalType] = useState<'Dr' | 'Cr'>('Dr');
  const [gstin, setGstin] = useState('');
  const [state, setState] = useState(activeCompany?.state || 'Maharashtra');
  const [stateCode, setStateCode] = useState(activeCompany?.stateCode || '27');
  const [address, setAddress] = useState('');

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
    if (!ledgerName.trim()) {
      alert('Please enter a ledger name');
      return;
    }

    const group = groups.find(g => g.id === groupId);
    const newLedger: Ledger = {
      id: generateId('led'),
      companyId: activeCompany?.id || '',
      name: ledgerName.trim(),
      groupId,
      groupName: group?.name || 'General',
      openingBalancePaise: rupeesToPaise(opBalRupees || 0),
      openingBalanceType: opBalType,
      gstin: gstin.trim() || undefined,
      state,
      stateCode,
      address: address.trim() || undefined
    };

    await saveLedger(newLedger);
    if (onSuccess) {
      onSuccess(newLedger.id, newLedger.name, 'ledger');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">
          Ledger Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={ledgerName}
          onChange={(e) => setLedgerName(e.target.value)}
          placeholder="e.g. Reliance Retail Ltd or Axis Bank"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Parent Group (Under) *
        </label>
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
        >
          {groups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name} ({grp.nature})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Party GSTIN (Optional)
          </label>
          <input
            type="text"
            maxLength={15}
            value={gstin}
            onChange={(e) => handleGstinChange(e.target.value)}
            placeholder="27AAAAA0000A1Z5"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none uppercase"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            State of Supply
          </label>
          <select
            value={state}
            onChange={(e) => handleStateChange(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>
                {s.code} - {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Opening Balance (₹)
          </label>
          <input
            type="number"
            step="0.01"
            value={opBalRupees}
            onChange={(e) => setOpBalRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Dr / Cr
          </label>
          <div className="flex bg-[#0B1A2C] border border-[#2C4F76] rounded p-0.5">
            <button
              type="button"
              onClick={() => setOpBalType('Dr')}
              className={`flex-1 py-1 rounded text-xs font-bold ${
                opBalType === 'Dr' ? 'bg-sky-600 text-white' : 'text-slate-400'
              }`}
            >
              Dr (Debit)
            </button>
            <button
              type="button"
              onClick={() => setOpBalType('Cr')}
              className={`flex-1 py-1 rounded text-xs font-bold ${
                opBalType === 'Cr' ? 'bg-amber-600 text-white' : 'text-slate-400'
              }`}
            >
              Cr (Credit)
            </button>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1">
          Address
        </label>
        <textarea
          rows={2}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="Street, City, Pincode"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
        />
      </div>

      <div className="flex justify-end space-x-2 pt-2 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel (Esc)
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Ledger</span>
        </button>
      </div>
    </form>
  );
};
