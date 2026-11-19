import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { paiseToRupees, rupeesToPaise, generateId } from '../../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';

interface VoucherLedgerGridProps {
  form: VoucherFormReturn;
}

export const VoucherLedgerGrid: React.FC<VoucherLedgerGridProps> = ({ form }) => {
  const {
    ledgers,
    openMasterModal,
    entries,
    setEntries
  } = form;

  return (
    <div className="bg-[#12273F] rounded-lg border border-[#23456C] overflow-hidden">
      <div className="bg-[#183556] px-3 py-2 border-b border-[#23456C] flex items-center justify-between">
        <span className="text-xs font-bold uppercase font-mono text-white">
          Tally Classic Accounting Table (Dr / Cr)
        </span>
        <button
          type="button"
          onClick={() => openMasterModal('ledger')}
          className="text-xs bg-[#1C3E60] hover:bg-[#254F7C] text-amber-300 px-2 py-1 rounded border border-[#2C4F76] font-mono"
        >
          + Alt+C New Ledger
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#23456C] bg-[#0F2236] text-[10px] font-mono text-slate-400 uppercase">
              <th className="py-2 px-3 w-20">By/To</th>
              <th className="py-2 px-3">Particulars (Ledger)</th>
              <th className="py-2 px-3 text-right w-36">Debit Amount (₹)</th>
              <th className="py-2 px-3 text-right w-36">Credit Amount (₹)</th>
              <th className="py-2 px-2 text-center w-12">Del</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A334F]">
            {entries.map((entry, idx) => (
              <tr key={entry.id} className="hover:bg-[#142A43]">
                <td className="py-2 px-3">
                  <select
                    value={entry.type}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].type = e.target.value as 'Dr' | 'Cr';
                      setEntries(updated);
                    }}
                    className="bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-1 text-xs font-bold font-mono text-amber-300 focus:outline-none"
                  >
                    <option value="Dr">Dr (By)</option>
                    <option value="Cr">Cr (To)</option>
                  </select>
                </td>

                <td className="py-2 px-3">
                  <select
                    value={entry.ledgerId}
                    onChange={(e) => {
                      const updated = [...entries];
                      const led = ledgers.find((l) => l.id === e.target.value);
                      updated[idx].ledgerId = e.target.value;
                      updated[idx].ledgerName = led?.name || '';
                      setEntries(updated);
                    }}
                    className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs text-white focus:outline-none"
                  >
                    {ledgers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.groupName || l.groupId})
                      </option>
                    ))}
                  </select>
                </td>

                <td className="py-2 px-3 text-right">
                  <input
                    type="number"
                    step="0.01"
                    disabled={entry.type !== 'Dr'}
                    value={entry.type === 'Dr' ? (entry.amountPaise ? paiseToRupees(entry.amountPaise) : '') : ''}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].amountPaise = rupeesToPaise(e.target.value);
                      setEntries(updated);
                    }}
                    placeholder={entry.type === 'Dr' ? '0.00' : '-'}
                    className={`w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-right font-mono text-white ${entry.type !== 'Dr' ? 'opacity-30 cursor-not-allowed' : ''}`}
                  />
                </td>

                <td className="py-2 px-3 text-right">
                  <input
                    type="number"
                    step="0.01"
                    disabled={entry.type !== 'Cr'}
                    value={entry.type === 'Cr' ? (entry.amountPaise ? paiseToRupees(entry.amountPaise) : '') : ''}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].amountPaise = rupeesToPaise(e.target.value);
                      setEntries(updated);
                    }}
                    placeholder={entry.type === 'Cr' ? '0.00' : '-'}
                    className={`w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-right font-mono text-white ${entry.type !== 'Cr' ? 'opacity-30 cursor-not-allowed' : ''}`}
                  />
                </td>

                <td className="py-2 px-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (entries.length > 2) {
                        setEntries(entries.filter((_, i) => i !== idx));
                      }
                    }}
                    className="text-red-400 hover:text-red-300 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="p-2 bg-[#0F2236] border-t border-[#23456C] flex justify-between">
        <button
          type="button"
          onClick={() => {
            setEntries([
              ...entries,
              {
                id: generateId('ve'),
                ledgerId: ledgers[0]?.id || '',
                ledgerName: ledgers[0]?.name || '',
                type: 'Cr',
                amountPaise: 0
              }
            ]);
          }}
          className="text-xs text-[#F7B500] hover:underline flex items-center space-x-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add Dr/Cr Row</span>
        </button>

        <span className="text-[11px] font-mono text-slate-400">
          Total Rows: {entries.length}
        </span>
      </div>
    </div>
  );
};
