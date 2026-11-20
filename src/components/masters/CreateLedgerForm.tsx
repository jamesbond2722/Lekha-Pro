import React from 'react';
import { Ledger, INDIAN_STATES } from '../../types';
import { LedgerExtendedFields } from './LedgerExtendedFields';
import { Check, AlertCircle, AlertTriangle } from 'lucide-react';
import { useLedgerFormState } from './useLedgerFormState';

interface CreateLedgerFormProps {
  ledgerToEdit?: Ledger | null;
  onSuccess?: (createdId: string, createdName: string, type: 'ledger') => void;
  onCancel: () => void;
}

export const CreateLedgerForm: React.FC<CreateLedgerFormProps> = ({
  ledgerToEdit,
  onSuccess,
  onCancel
}) => {
  const form = useLedgerFormState(ledgerToEdit, onSuccess);
  const isCreditor = form.selectedGroup?.name === 'Sundry Creditors' || form.effectiveLine?.startsWith('BS.L.C.TP');

  return (
    <form onSubmit={form.handleSubmit} className="space-y-3 text-xs max-h-[80vh] overflow-y-auto pr-1">
      {form.error && (
        <div className="p-2.5 rounded bg-rose-950/80 border border-rose-700 text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{form.error}</span>
        </div>
      )}

      {form.hasVouchers && (
        <div className="p-2.5 bg-amber-950/60 border border-amber-600 rounded text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Existing Vouchers Recorded</div>
            <div className="text-[11px] text-amber-300">
              This ledger has active voucher entries. Modifying opening balance will alter trial balance and report totals.
            </div>
            <label className="flex items-center gap-2 mt-1.5 cursor-pointer text-white font-semibold">
              <input
                type="checkbox"
                checked={form.confirmWithVouchers}
                onChange={(e) => form.setConfirmWithVouchers(e.target.checked)}
                className="rounded border-amber-500"
              />
              <span>I understand and confirm opening balance alteration</span>
            </label>
          </div>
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
          value={form.ledgerName}
          onChange={(e) => form.setLedgerName(e.target.value)}
          placeholder="e.g. Reliance Retail Ltd or Axis Bank"
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-sm text-white focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-slate-300 font-semibold mb-1">
          Parent Group (Under) *
        </label>
        <select
          value={form.groupId}
          onChange={(e) => form.setGroupId(e.target.value)}
          className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-white focus:outline-none"
        >
          {form.groups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name} ({grp.nature})
            </option>
          ))}
        </select>
      </div>

      {/* Statement Line Mapping feedback */}
      <div className="bg-[#0B1A2C] border border-[#1C3E60] rounded p-2">
        <div className="text-[10px] font-mono font-bold uppercase text-slate-400 mb-0.5">
          Statement Line Mapping
        </div>
        {form.lineDisplay ? (
          <div className="text-emerald-400 font-medium flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>This will appear in the {form.lineDisplay}</span>
          </div>
        ) : (
          <div className="text-amber-400 font-medium flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Under Suspense A/c (Unmapped by design: must be cleared before finalisation)</span>
          </div>
        )}
      </div>

      {/* MSME Classification */}
      {isCreditor && (
        <div className="bg-[#142C48] p-2 rounded border border-[#2C4F76]">
          <label className="block text-amber-300 font-semibold font-mono text-[11px] mb-1">
            MSME Classification
          </label>
          <select
            value={form.msmeStatus}
            onChange={(e) => form.setMsmeStatus(e.target.value as any)}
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
            value={form.opBalRupees}
            onChange={(e) => form.setOpBalRupees(e.target.value)}
            placeholder="0.00"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 font-mono text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">Type</label>
          <select
            value={form.opBalType}
            onChange={(e) => form.setOpBalType(e.target.value as any)}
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
            value={form.gstin}
            onChange={(e) => form.handleGstinChange(e.target.value)}
            placeholder="27ABCDE1234F1Z5"
            className="w-full bg-[#0B1A2C] border border-[#2C4F76] rounded px-3 py-1.5 font-mono uppercase text-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-slate-300 font-semibold mb-1">State</label>
          <select
            value={form.state}
            onChange={(e) => form.handleStateChange(e.target.value)}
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

      {/* Extended Contact, Credit, & Banking Details */}
      <LedgerExtendedFields
        alias={form.alias}
        setAlias={form.setAlias}
        phone={form.phone}
        setPhone={form.setPhone}
        email={form.email}
        setEmail={form.setEmail}
        address={form.address}
        setAddress={form.setAddress}
        creditPeriodDays={form.creditPeriodDays}
        setCreditPeriodDays={form.setCreditPeriodDays}
        creditLimitRupees={form.creditLimitRupees}
        setCreditLimitRupees={form.setCreditLimitRupees}
        bankAccountNo={form.bankAccountNo}
        setBankAccountNo={form.setBankAccountNo}
        bankIfsc={form.bankIfsc}
        setBankIfsc={form.setBankIfsc}
        bankName={form.bankName}
        setBankName={form.setBankName}
        bankBranch={form.bankBranch}
        setBankBranch={form.setBankBranch}
      />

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
          <span>{ledgerToEdit ? 'Update Ledger' : 'Save Ledger'}</span>
        </button>
      </div>
    </form>
  );
};
