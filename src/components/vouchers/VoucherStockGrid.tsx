import React from 'react';
import { VoucherFormReturn } from './useVoucherForm';
import { formatPaise, paiseToRupees, rupeesToPaise, parseQty } from '../../utils/formatters';
import { Plus, Trash2 } from 'lucide-react';
import { useGridNavigation } from '../../shortcuts/useGridNavigation';
import { SearchableSelect } from '../common/SearchableSelect';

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
    handleRemoveStockEntry,
    handleSave
  } = form;

  const party = ledgers.find((l) => l.id === partyLedgerId);

  const handleAddBlankRow = () => {
    if (stockItems.length > 0) handleAddStockItem(stockItems[0].id);
  };

  const handleInlineStockCreate = (rowIndex: number) => {
    openMasterModal('stockItem', (newId) => {
      if (stockEntries[rowIndex]) {
        const item = stockItems.find((s) => s.id === newId);
        if (item) {
          handleUpdateStockEntry(rowIndex, {
            itemId: item.id,
            itemName: item.name,
            hsnCode: item.hsnCode,
            unitSymbol: item.unitSymbol,
            ratePaise: item.standardSellingPricePaise || 0,
            gstRatePercent: item.gstRatePercent
          });
        }
      } else {
        handleAddStockItem(newId);
      }
      focusCell(rowIndex, 1);
    });
  };

  const { focusCell, handleCellKeyDown } = useGridNavigation({
    gridId: 'voucher_stock_grid',
    rowCount: stockEntries.length,
    colCount: 3, // 0: Item, 1: Qty, 2: Rate
    onAddRow: handleAddBlankRow,
    onDeleteRow: (row) => handleRemoveStockEntry(row),
    onSave: () => handleSave(),
    onInlineCreate: (row) => handleInlineStockCreate(row)
  });

  const partyOptions = ledgers.map((l) => ({
    id: l.id,
    label: l.name,
    subLabel: l.groupName || l.groupId,
    badge: l.state || undefined
  }));

  const stockOptions = stockItems.map((item) => ({
    id: item.id,
    label: item.name,
    subLabel: `HSN: ${item.hsnCode}`,
    badge: `Stock: ${item.currentQty} ${item.unitSymbol}`
  }));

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
              onClick={() => openMasterModal('ledger', (newId) => setPartyLedgerId(newId))}
              className="text-[11px] text-[#F7B500] hover:underline flex items-center space-x-1"
            >
              <Plus className="w-3 h-3" />
              <span>Alt+C New Party</span>
            </button>
          </div>
          <SearchableSelect
            value={partyLedgerId}
            options={partyOptions}
            placeholder="-- Select / Search Party Ledger --"
            onChange={(id) => setPartyLedgerId(id)}
            onAltC={() => openMasterModal('ledger', (newId) => setPartyLedgerId(newId))}
          />
        </div>

        {partyLedgerId && (
          <div className="text-xs bg-[#0A1828] p-2 rounded border border-[#203F64] shrink-0 font-mono">
            <div className="text-slate-400">GSTIN: <span className="text-slate-200">{party?.gstin || 'Unregistered'}</span></div>
            <div className="text-slate-400">State: <span className="text-amber-400">{party?.state || 'Maharashtra'}</span></div>
          </div>
        )}
      </div>

      {/* Items Table */}
      <div className="bg-[#12273F] rounded-lg border border-[#23456C] overflow-hidden">
        <div className="bg-[#183556] px-3 py-2 border-b border-[#23456C] flex items-center justify-between">
          <span className="text-xs font-bold uppercase font-mono text-white">
            Stock Items • Enter: Next • Esc: Back • Alt+D: Del • Ctrl+A: Save
          </span>
          <button
            type="button"
            onClick={() => handleInlineStockCreate(stockEntries.length)}
            className="text-xs bg-[#1C3E60] hover:bg-[#254F7C] text-slate-200 px-2 py-1 rounded border border-[#2C4F76] font-mono"
          >
            + Alt+C New Item
          </button>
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
                {isInterState ? <th className="py-2 px-2 text-right">IGST (₹)</th> : (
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
                    No items added yet. Click &quot;+ Add Item&quot; or press Enter to begin.
                  </td>
                </tr>
              ) : (
                stockEntries.map((se, idx) => (
                  <tr key={se.id} className="hover:bg-[#142A43]">
                    <td className="py-2 px-3 min-w-[180px]">
                      <SearchableSelect
                        gridId="voucher_stock_grid"
                        gridRow={idx}
                        gridCol={0}
                        value={se.itemId}
                        options={stockOptions}
                        placeholder="Search stock item..."
                        onChange={(id) => {
                          const item = stockItems.find((s) => s.id === id);
                          if (item) {
                            handleUpdateStockEntry(idx, {
                              itemId: item.id,
                              itemName: item.name,
                              hsnCode: item.hsnCode,
                              unitSymbol: item.unitSymbol,
                              ratePaise: item.standardSellingPricePaise || 0,
                              gstRatePercent: item.gstRatePercent
                            });
                          }
                        }}
                        onEnter={() => focusCell(idx, 1)}
                        onEsc={() => focusCell(Math.max(0, idx - 1), 2)}
                        onAltC={() => handleInlineStockCreate(idx)}
                      />
                    </td>
                    <td className="py-2 px-2 font-mono text-slate-400">{se.hsnCode}</td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step="any"
                        min="0"
                        data-grid-id="voucher_stock_grid"
                        data-grid-row={idx}
                        data-grid-col={1}
                        value={se.qty}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 1)}
                        onChange={(e) => {
                          try {
                            const qMilli = parseQty(e.target.value);
                            handleUpdateStockEntry(idx, { qty: qMilli / 1000, qtyMilli: qMilli });
                          } catch { /* ignore */ }
                        }}
                        className="w-16 bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-0.5 text-right font-mono text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                    </td>
                    <td className="py-2 px-2 text-center font-mono text-slate-400">{se.unitSymbol}</td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        step="0.01"
                        data-grid-id="voucher_stock_grid"
                        data-grid-row={idx}
                        data-grid-col={2}
                        value={paiseToRupees(se.ratePaise)}
                        onKeyDown={(e) => handleCellKeyDown(e, idx, 2)}
                        onChange={(e) => handleUpdateStockEntry(idx, { ratePaise: rupeesToPaise(e.target.value) })}
                        className="w-24 bg-[#0A1828] border border-[#2C4F76] rounded px-1.5 py-0.5 text-right font-mono text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
                      />
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-200">{formatPaise(se.amountPaise, false)}</td>
                    <td className="py-2 px-2 text-center font-mono text-amber-300">{se.gstRatePercent}%</td>
                    {isInterState ? (
                      <td className="py-2 px-2 text-right font-mono text-purple-300">{formatPaise(se.igstPaise, false)}</td>
                    ) : (
                      <>
                        <td className="py-2 px-2 text-right font-mono text-emerald-300">{formatPaise(se.cgstPaise, false)}</td>
                        <td className="py-2 px-2 text-right font-mono text-emerald-300">{formatPaise(se.sgstPaise, false)}</td>
                      </>
                    )}
                    <td className="py-2 px-2 text-right font-mono font-bold text-white">{formatPaise(se.totalPaise, false)}</td>
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveStockEntry(idx)}
                        className="text-red-400 hover:text-red-300 p-1 rounded"
                        title="Delete line (Alt+D)"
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

        <div className="p-2 bg-[#0F2236] border-t border-[#23456C] flex justify-between items-center">
          <button
            type="button"
            onClick={handleAddBlankRow}
            className="text-xs text-[#F7B500] hover:underline flex items-center space-x-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Add Line (or press Enter on last line)</span>
          </button>
          <span className="text-[11px] text-slate-400 font-mono">
            Save: <kbd className="text-amber-400 font-bold">Ctrl+A</kbd> • Delete Line: <kbd className="text-amber-400 font-bold">Alt+D</kbd>
          </span>
        </div>
      </div>
    </div>
  );
};
