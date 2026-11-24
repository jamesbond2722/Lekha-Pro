import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { paiseToRupees, rupeesToPaise, generateId } from '../../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';
import { useGridNavigation } from '../../shortcuts/useGridNavigation';
import { SearchableSelect } from '../common/SearchableSelect';
import { useApp } from '../../context/AppContext';
import { getPickerLedgers, groupNameFor } from '../../shared/ledgerPickerRules';

interface VoucherLedgerGridProps {
  form: VoucherFormReturn;
}

export const VoucherLedgerGrid: React.FC<VoucherLedgerGridProps> = ({ form }) => {
  const {
    ledgers,
    activeType,
    openMasterModal,
    entries,
    setEntries,
    handleSave
  } = form;

  // Only the accounts this voucher type may use (Design D6.1). The rule table is
  // data in src/shared/ledgerPickerRules.ts, not scattered conditions.
  const { groups } = useApp();
  const pickerLedgers = getPickerLedgers({ voucherType: activeType, field: 'line', ledgers, groups });

  // A ledger already on the voucher stays visible even if the rule hides it, so
  // changing the voucher type never blanks a line the accountant already filled.
  const optionLedgers = [...pickerLedgers];
  for (const entry of entries) {
    const chosen = ledgers.find((l) => l.id === entry.ledgerId);
    if (chosen && !optionLedgers.some((l) => l.id === chosen.id)) optionLedgers.push(chosen);
  }

  const handleAddRow = () => {
    setEntries([
      ...entries,
      {
        id: generateId('ve'),
        ledgerId: pickerLedgers[0]?.id || '',
        ledgerName: pickerLedgers[0]?.name || '',
        type: 'Cr',
        amountPaise: 0
      }
    ]);
  };

  const handleDeleteRow = (rowIndex: number) => {
    if (entries.length > 2) {
      setEntries(entries.filter((_, i) => i !== rowIndex));
    }
  };

  const handleInlineCreate = (rowIndex: number) => {
    openMasterModal('ledger', (newId, newName) => {
      const updated = [...entries];
      if (updated[rowIndex]) {
        updated[rowIndex].ledgerId = newId;
        updated[rowIndex].ledgerName = newName;
        setEntries(updated);
        // Advance to amount column
        focusCell(rowIndex, 2);
      }
    });
  };

  const { focusCell, handleCellKeyDown } = useGridNavigation({
    gridId: 'voucher_ledger_grid',
    rowCount: entries.length,
    colCount: 3, // 0: Type, 1: Ledger, 2: Amount
    onAddRow: handleAddRow,
    onDeleteRow: handleDeleteRow,
    onSave: () => handleSave(),
    onInlineCreate: (row) => handleInlineCreate(row)
  });

  // The group is shown as plain text: never a raw id and never in brackets.
  const ledgerOptions = optionLedgers.map((l) => ({
    id: l.id,
    label: l.name,
    subLabel: groupNameFor(l, groups) || undefined,
    badge: l.state ? l.state : undefined
  }));

  return (
    <div className="bg-[#12273F] rounded-lg border border-[#23456C] overflow-hidden">
      <div className="bg-[#183556] px-3 py-2 border-b border-[#23456C] flex items-center justify-between">
        <span className="text-xs font-bold uppercase font-mono text-white">
          Tally Classic Accounting Table (Dr / Cr) • Enter: Next • Esc: Back • Alt+D: Del • Ctrl+A: Save
        </span>
        <button
          type="button"
          onClick={() => handleInlineCreate(entries.length - 1)}
          className="text-xs bg-[#1C3E60] hover:bg-[#254F7C] text-amber-300 px-2 py-1 rounded border border-[#2C4F76] font-mono"
        >
          + Alt+C New Ledger
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#23456C] bg-[#0F2236] text-xs font-mono text-slate-400 uppercase">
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
                {/* Col 0: Type */}
                <td className="py-2 px-3">
                  <select
                    data-grid-id="voucher_ledger_grid"
                    data-grid-row={idx}
                    data-grid-col={0}
                    value={entry.type}
                    onKeyDown={(e) => handleCellKeyDown(e, idx, 0)}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].type = e.target.value as 'Dr' | 'Cr';
                      setEntries(updated);
                    }}
                    className="bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-1 text-xs font-bold font-mono text-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-400"
                  >
                    <option value="Dr">Dr (By)</option>
                    <option value="Cr">Cr (To)</option>
                  </select>
                </td>

                {/* Col 1: Ledger Searchable Select */}
                <td className="py-2 px-3">
                  <SearchableSelect
                    gridId="voucher_ledger_grid"
                    gridRow={idx}
                    gridCol={1}
                    value={entry.ledgerId}
                    options={ledgerOptions}
                    placeholder="Type to search ledger..."
                    onChange={(id) => {
                      const updated = [...entries];
                      const led = ledgers.find((l) => l.id === id);
                      updated[idx].ledgerId = id;
                      updated[idx].ledgerName = led?.name || '';
                      setEntries(updated);
                    }}
                    onEnter={() => focusCell(idx, 2)}
                    onEsc={() => focusCell(idx, 0)}
                    onAltC={() => handleInlineCreate(idx)}
                  />
                </td>

                {/* Col 2: Amount (Debit or Credit) */}
                <td className="py-2 px-3 text-right">
                  <input
                    type="number"
                    step="0.01"
                    disabled={entry.type !== 'Dr'}
                    data-grid-id="voucher_ledger_grid"
                    data-grid-row={idx}
                    data-grid-col={entry.type === 'Dr' ? 2 : undefined}
                    value={entry.type === 'Dr' ? (entry.amountPaise ? paiseToRupees(entry.amountPaise) : '') : ''}
                    onKeyDown={(e) => {
                      if (entry.type === 'Dr') handleCellKeyDown(e, idx, 2);
                    }}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].amountPaise = rupeesToPaise(e.target.value);
                      setEntries(updated);
                    }}
                    placeholder={entry.type === 'Dr' ? '0.00' : '-'}
                    className={`w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-right font-mono text-white focus:outline-none focus:ring-1 focus:ring-amber-400 ${entry.type !== 'Dr' ? 'opacity-30 cursor-not-allowed' : ''}`}
                  />
                </td>

                <td className="py-2 px-3 text-right">
                  <input
                    type="number"
                    step="0.01"
                    disabled={entry.type !== 'Cr'}
                    data-grid-id="voucher_ledger_grid"
                    data-grid-row={idx}
                    data-grid-col={entry.type === 'Cr' ? 2 : undefined}
                    value={entry.type === 'Cr' ? (entry.amountPaise ? paiseToRupees(entry.amountPaise) : '') : ''}
                    onKeyDown={(e) => {
                      if (entry.type === 'Cr') handleCellKeyDown(e, idx, 2);
                    }}
                    onChange={(e) => {
                      const updated = [...entries];
                      updated[idx].amountPaise = rupeesToPaise(e.target.value);
                      setEntries(updated);
                    }}
                    placeholder={entry.type === 'Cr' ? '0.00' : '-'}
                    className={`w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-right font-mono text-white focus:outline-none focus:ring-1 focus:ring-amber-400 ${entry.type !== 'Cr' ? 'opacity-30 cursor-not-allowed' : ''}`}
                  />
                </td>

                {/* Col 3: Delete */}
                <td className="py-2 px-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(idx)}
                    className="text-red-400 hover:text-red-300 p-1"
                    title="Delete row (Alt+D)"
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
          onClick={handleAddRow}
          className="text-xs text-[#F7B500] hover:underline flex items-center space-x-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>+ Add Entry Line (or press Enter on last line)</span>
        </button>
        <span className="text-xs text-slate-400 font-mono">
          Save: <kbd className="text-amber-400 font-bold">Ctrl+A</kbd> • Delete Line: <kbd className="text-amber-400 font-bold">Alt+D</kbd>
        </span>
      </div>
    </div>
  );
};
