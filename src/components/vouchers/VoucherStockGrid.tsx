import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise, paiseToRupees, rupeesToPaise, parseQty, formatQty } from '../../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';

interface VoucherStockGridProps {
  form: VoucherFormReturn;
}

export const VoucherStockGrid: React.FC<VoucherStockGridProps> = ({ form }) => {
  const {
    activeType,
    ledgers,
    stockItems,
    openMasterModal,
    partyLedgerId,
    setPartyLedgerId,
    isInterState,
    stockEntries,
    handleAddStockItem,
    handleUpdateStockEntry,
    handleRemoveStockEntry
  } = form;

  const party = ledgers.find((l) => l.id === partyLedgerId);

  return (
    <div className="space-y-4">
      {/* Party Selector Card */}
      <div className="bg-[#12273F] p-3 rounded-lg border border-[#23456C] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs font-bold uppercase text-amber-300 font-mono">
              {activeType === 'Sales' ? 'Buyer / Customer Party (Debit)' : 'Supplier / Vendor Party (Credit)'}
            </label>
            <button
              type="button"
              onClick={() => openMasterModal('ledger')}
              className="text-[11px] text-[#F7B500] hover:underline flex items-center space-x-1"
            >
              <Plus className="w-3 h-3" />
              <span>Alt+C New Party</span>
            </button>
          </div>
          <select
            value={partyLedgerId}
            onChange={(e) => setPartyLedgerId(e.target.value)}
            className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-1.5 text-xs text-white focus:outline-none font-semibold"
          >
            <option value="">-- Select Party Ledger --</option>
            {ledgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.groupName || l.groupId}) {l.state ? `[${l.state}]` : ''}
              </option>
            ))}
          </select>
        </div>

        {partyLedgerId && (
          <div className="text-xs bg-[#0A1828] p-2 rounded border border-[#203F64] shrink-0 font-mono">
            <div className="text-slate-400">
              GSTIN: <span className="text-slate-200">{party?.gstin || 'Unregistered'}</span>
            </div>
            <div className="text-slate-400">
              State: <span className="text-amber-400">{party?.state || 'Maharashtra'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Items Table */}
      <div className="bg-[#12273F] rounded-lg border border-[#23456C] overflow-hidden">
        <div className="bg-[#183556] px-3 py-2 border-b border-[#23456C] flex items-center justify-between">
          <span className="text-xs font-bold uppercase font-mono text-white">
            Stock Items & Taxable Supplies
          </span>
          <div className="flex items-center space-x-2">
            <select
              onChange={(e) => {
                if (e.target.value) {
                  handleAddStockItem(e.target.value);
                  e.target.value = '';
                }
              }}
              className="bg-[#0A1828] text-xs text-amber-300 border border-[#2C4F76] rounded px-2 py-1 font-semibold focus:outline-none"
            >
              <option value="">+ Add Item from Inventory...</option>
              {stockItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} (Stock: {item.currentQty} {item.unitSymbol})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => openMasterModal('stockItem')}
              className="text-xs bg-[#1C3E60] hover:bg-[#254F7C] text-slate-200 px-2 py-1 rounded border border-[#2C4F76] font-mono"
            >
              + Alt+C New Item
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#23456C] bg-[#0F2236] text-[10px] font-mono text-slate-400 uppercase">
                <th className="py-2 px-3">Item Description</th>
                <th className="py-2 px-2">HSN</th>
                <th className="py-2 px-2 text-right">Qty</th>
                <th className="py-2 px-2 text-center">Unit</th>
                <th className="py-2 px-2 text-right">Rate (₹)</th>
                <th className="py-2 px-2 text-right">Amount (₹)</th>
                <th className="py-2 px-2 text-center">GST %</th>
                {isInterState ? (
                  <th className="py-2 px-2 text-right">IGST (₹)</th>
                ) : (
                  <>
                    <th className="py-2 px-2 text-right">CGST (₹)</th>
                    <th className="py-2 px-2 text-right">SGST (₹)</th>
                  </>
                )}
                <th className="py-2 px-2 text-right">Total (₹)</th>
                <th className="py-2 px-2 text-center">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A334F]">
              {stockEntries.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-6 text-center text-slate-400">
                    No items added yet. Click "+ Add Item from Inventory" above to add products.
                  </td>
                </tr>
              ) : (
                stockEntries.map((se, idx) => (
                  <tr key={se.id} className="hover:bg-[#142A43]">
                    <td className="py-2 px-3 font-semibold text-white">
                      {se.itemName}
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-400">
                      {se.hsnCode}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={se.qty}
                        onChange={(e) => {
                          const valStr = e.target.value;
                          try {
                            const qMilli = parseQty(valStr);
                            handleUpdateStockEntry(idx, { qty: qMilli / 1000, qtyMilli: qMilli });
                          } catch {
                            // ignore negative/invalid
                          }
                        }}
                        className="w-16 bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-0.5 text-right font-mono text-white"
                      />
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-400">
                      {se.unitSymbol}
                    </td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step="0.01"
                        value={paiseToRupees(se.ratePaise)}
                        onChange={(e) => handleUpdateStockEntry(idx, { ratePaise: rupeesToPaise(e.target.value) })}
                        className="w-24 bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-0.5 text-right font-mono text-white"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-200">
                      {formatPaise(se.amountPaise, false)}
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-amber-300">
                      {se.gstRatePercent}%
                    </td>
                    {isInterState ? (
                      <td className="py-2 px-2 text-right font-mono text-purple-300">
                        {formatPaise(se.igstPaise, false)}
                      </td>
                    ) : (
                      <>
                        <td className="py-2 px-2 text-right font-mono text-emerald-300">
                          {formatPaise(se.cgstPaise, false)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-300">
                          {formatPaise(se.sgstPaise, false)}
                        </td>
                      </>
                    )}
                    <td className="py-2 px-2 text-right font-mono font-bold text-white">
                      {formatPaise(se.totalPaise, false)}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveStockEntry(idx)}
                        className="text-red-400 hover:text-red-300 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
