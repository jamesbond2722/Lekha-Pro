import React, { useState } from 'react';
import { formatPaise } from '../../utils/formatters';
import { Check, Calendar } from 'lucide-react';

export interface BrsRow {
  entryId: string;
  voucherId: string;
  voucherNo: string;
  voucherType: string;
  date: string;
  partyName: string;
  debitPaise: number;
  creditPaise: number;
  bankClearingDate?: string | null;
}

interface BrsReconciliationTableProps {
  rows: BrsRow[];
  onReconcile: (entryId: string, bankDate: string) => Promise<void>;
  loading?: boolean;
}

export const BrsReconciliationTable: React.FC<BrsReconciliationTableProps> = ({
  rows,
  onReconcile,
  loading
}) => {
  const [clearingDates, setClearingDates] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const handleDateChange = (id: string, date: string) => {
    setClearingDates((prev) => ({ ...prev, [id]: date }));
  };

  const handleSave = async (row: BrsRow) => {
    const chosenDate = clearingDates[row.entryId] || new Date().toISOString().split('T')[0];
    setSavingId(row.entryId);
    try {
      await onReconcile(row.entryId, chosenDate);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-[#102A45] border border-[#234E70] rounded overflow-hidden shadow">
      <div className="bg-[#173B60] px-4 py-2.5 border-b border-[#234E70] flex justify-between items-center">
        <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider font-mono">
          Bank Statement Reconciliation Entries ({rows.length})
        </h3>
        <span className="text-xs text-slate-400">
          Set Bank Clearing Date & Reconcile
        </span>
      </div>

      <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#0C2238] text-slate-300 font-mono sticky top-0 border-b border-[#234E70] z-10">
            <tr>
              <th className="p-2.5 border-r border-[#234E70] w-24">Date</th>
              <th className="p-2.5 border-r border-[#234E70] w-32">Voucher No</th>
              <th className="p-2.5 border-r border-[#234E70]">Particulars</th>
              <th className="p-2.5 border-r border-[#234E70] text-right w-28">Debit (Deposit)</th>
              <th className="p-2.5 border-r border-[#234E70] text-right w-28">Credit (Withdrawal)</th>
              <th className="p-2.5 border-r border-[#234E70] w-36">Bank Date</th>
              <th className="p-2.5 text-center w-28">Status / Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1D4064] text-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-slate-400">
                  {loading ? 'Loading bank transactions...' : 'No bank voucher entries found for this ledger.'}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isCleared = !!row.bankClearingDate;
                const currentDate = clearingDates[row.entryId] || row.bankClearingDate || '';

                return (
                  <tr key={row.entryId} className="hover:bg-[#16385B] transition">
                    <td className="p-2.5 border-r border-[#1D4064] font-mono">{row.date}</td>
                    <td className="p-2.5 border-r border-[#1D4064] font-mono text-amber-200 font-bold">{row.voucherNo}</td>
                    <td className="p-2.5 border-r border-[#1D4064]">
                      <div className="font-semibold text-slate-100">{row.partyName}</div>
                      <div className="text-[11px] text-slate-400">{row.voucherType}</div>
                    </td>
                    <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-emerald-400">
                      {row.debitPaise > 0 ? formatPaise(row.debitPaise) : '-'}
                    </td>
                    <td className="p-2.5 border-r border-[#1D4064] text-right font-num font-bold text-rose-300">
                      {row.creditPaise > 0 ? formatPaise(row.creditPaise) : '-'}
                    </td>
                    <td className="p-2.5 border-r border-[#1D4064]">
                      {isCleared ? (
                        <span className="font-mono text-emerald-300 font-semibold">{row.bankClearingDate}</span>
                      ) : (
                        <div className="flex items-center space-x-1">
                          <input
                            type="date"
                            value={currentDate}
                            onChange={(e) => handleDateChange(row.entryId, e.target.value)}
                            className="bg-[#0B1E32] border border-[#2A5580] text-xs px-2 py-1 rounded text-white font-mono focus:border-amber-400 outline-none w-full"
                          />
                        </div>
                      )}
                    </td>
                    <td className="p-2.5 text-center">
                      {isCleared ? (
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-700">
                          <Check className="w-3 h-3" />
                          <span>Cleared</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={savingId === row.entryId}
                          onClick={() => handleSave(row)}
                          className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded text-xs transition shadow flex items-center justify-center space-x-1 w-full"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{savingId === row.entryId ? '...' : 'Clear'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
