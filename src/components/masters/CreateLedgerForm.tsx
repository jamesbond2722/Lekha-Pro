import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, INDIAN_STATES } from '../../types';
import { generateId, rupeesToPaise } from '../../utils/formatters';
import { getStatementLineDisplay } from '../../utils/statementLines';
import { Check, AlertCircle } from 'lucide-react';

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

  // Structured overrides
  const [msmeStatus, setMsmeStatus] = useState<'NONE' | 'MICRO' | 'SMALL' | 'MEDIUM'>('NONE');
  const [maturity, setMaturity] = useState<'CURRENT' | 'NON_CURRENT' | 'NA'>('NA');
  const [partnerRole, setPartnerRole] = useState<'NONE' | 'CAPITAL' | 'CURRENT' | 'DRAWINGS' | 'INTEREST' | 'REMUNERATION' | 'LOAN'>('NONE');
  const [error, setError] = useState<string | null>(null);

  const selectedGroup = groups.find((g) => g.id === groupId);

  // Compute effective line code
  let effectiveLine = selectedGroup?.fsLineCode || (selectedGroup as any)?.fs_line_code || null;
  if ((selectedGroup?.name === 'Sundry Creditors' || effectiveLine === 'BS.L.C.TP.OTH') && msmeStatus !== 'NONE') {
    effectiveLine = 'BS.L.C.TP.MSME';
  }

  const lineDisplay = getStatementLineDisplay(effectiveLine);

  const handleStateChange = (selectedStateName: string) => {
    setState(selectedStateName);
    const found = INDIAN_STATES.find((s) => s.name === selectedStateName);
    if (found) {
      setStateCode(found.code);
    }
  };

  const handleGstinChange = (val: string) => {
    const clean = val.toUpperCase().trim();
    setGstin(clean);
    if (clean.length >= 2) {
      const code = clean.substring(0, 2);
      const found = INDIAN_STATES.find((s) => s.code === code);
      if (found) {
        setState(found.name);
        setStateCode(found.code);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!ledgerName.trim()) {
      setError('Please enter a ledger name');
      return;
    }
    if (!effectiveLine && selectedGroup?.name !== 'Suspense A/c') {
      setError('Cannot save ledger without a valid financial statement line mapping.');
      return;
    }

    const newLedger: Ledger = {
      id: generateId('led'),
      companyId: activeCompany?.id || '',
      name: ledgerName.trim(),
      groupId,
      groupName: selectedGroup?.name || 'General',
      openingBalancePaise: rupeesToPaise(opBalRupees || 0),
      openingBalanceType: opBalType,
      gstin: gstin.trim() || undefined,
      state,
      stateCode,
      address: address.trim() || undefined,
      msmeStatus,
      maturity,
      partnerRole
    } as any;

    try {
      await saveLedger(newLedger);
      if (onSuccess) {
        onSuccess(newLedger.id, newLedger.name, 'ledger');
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    }
  };

  const isCreditor = selectedGroup?.name === 'Sundry Creditors' || effectiveLine?.startsWith('BS.L.C.TP');

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
      {error && (
        <div className="p-2.5 rounded bg-rose-950/80 border border-rose-700 text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div>
        <label className="block text-amber-300 font-bold uppercase font-mono mb-1">
          Ledger Name *
        </label>
        <input
          type="text"
          required
          autoFocus
          value={ledgerName}
          onChange={(e) => setLedgerName(e.target.value)}
          placeholder="e.g. Reliance Retail Ltd or Axis Bank"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-slate-300 font-semibold mb-1">
          Parent Group (Under) *
        </label>
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
        >
          {groups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name} ({grp.nature})
            </option>
          ))}
        </select>
      </div>

      {/* Live Statement Line Inherited Feedback */}
      <div className="bg-[#0B1A2C] border border-[#1C3E60] rounded-lg p-2.5">
        <div className="text-[10px] font-mono font-bold uppercase text-slate-400 mb-0.5">
          Statement Line Mapping
        </div>
        {lineDisplay ? (
          <div className="text-emerald-400 font-medium flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>This will appear in the {lineDisplay}</span>
          </div>
        ) : (
          <div className="text-amber-400 font-medium flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Under Suspense A/c (Unmapped by design: must be cleared before finalisation)</span>
          </div>
        )}
      </div>

      {/* Overrides: MSME status for creditors */}
      {isCreditor && (
        <div className="bg-[#142C48] p-2.5 rounded border border-[#2C4F76] space-y-1">
          <label className="block text-amber-300 font-semibold font-mono text-[11px]">
            MSME Classification (Creditor Override)
          </label>
          <select
            value={msmeStatus}
            onChange={(e) => setMsmeStatus(e.target.value as any)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-2 py-1 text-white text-xs focus:outline-none"
          >
            <option value="NONE">None (Other Trade Payable)</option>
            <option value="MICRO">Micro Enterprise (&le; ₹1 Cr / ₹5 Cr turnover)</option>
            <option value="SMALL">Small Enterprise (&le; ₹10 Cr / ₹50 Cr turnover)</option>
            <option value="MEDIUM">Medium Enterprise (&le; ₹50 Cr / ₹250 Cr turnover)</option>
          </select>
        </div>
      )}

      {/* Opening Balance */}
      <div className="grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <label className="block text-slate-300 font-semibold mb-1">Opening Balance (₹)</label>
          <input
            type="number"
            step="0.01"
            value={opBalRupees}
            onChange={(e) => setOpBalRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Type</label>
          <select
            value={opBalType}
            onChange={(e) => setOpBalType(e.target.value as any)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
          >
            <option value="Dr">Debit (Dr)</option>
            <option value="Cr">Credit (Cr)</option>
          </select>
        </div>
      </div>

      {/* GSTIN & State */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Party GSTIN</label>
          <input
            type="text"
            maxLength={15}
            value={gstin}
            onChange={(e) => handleGstinChange(e.target.value)}
            placeholder="27ABCDE1234F1Z5"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 font-mono uppercase text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">State</label>
          <select
            value={state}
            onChange={(e) => handleStateChange(e.target.value)}
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 text-white focus:outline-none"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.name}>
                {s.code} - {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex justify-end space-x-2 pt-3 border-t border-[#1C3E60]">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-1.5 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Ledger</span>
        </button>
      </div>
    </form>
  );
};
