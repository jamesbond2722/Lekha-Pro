import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Ledger, StockItem, INDIAN_STATES } from '../../types';
import { generateId, rupeesToPaise } from '../../utils/formatters';
import { X, Check, Plus, Box, Book } from 'lucide-react';

interface InlineMasterModalProps {
  onSuccess?: (createdId: string, createdName: string, type: 'ledger' | 'stockItem') => void;
}

export const InlineMasterModal: React.FC<InlineMasterModalProps> = ({ onSuccess }) => {
  const { 
    isMasterModalOpen, 
    closeMasterModal, 
    masterModalType, 
    activeCompany, 
    groups, 
    units, 
    saveLedger, 
    saveStockItem 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'ledger' | 'stockItem'>(masterModalType);

  // Ledger form state
  const [ledgerName, setLedgerName] = useState('');
  const [groupId, setGroupId] = useState(groups[0]?.id || 'grp_sundry_debtors');
  const [opBalRupees, setOpBalRupees] = useState('');
  const [opBalType, setOpBalType] = useState<'Dr' | 'Cr'>('Dr');
  const [gstin, setGstin] = useState('');
  const [state, setState] = useState(activeCompany?.state || 'Maharashtra');
  const [stateCode, setStateCode] = useState(activeCompany?.stateCode || '27');
  const [address, setAddress] = useState('');

  // Stock Item form state
  const [itemName, setItemName] = useState('');
  const [alias, setAlias] = useState('');
  const [unitId, setUnitId] = useState(units[0]?.id || 'unit_pcs');
  const [hsnCode, setHsnCode] = useState('8471');
  const [gstRate, setGstRate] = useState<number>(18);
  const [openingQty, setOpeningQty] = useState('');
  const [purchaseRateRupees, setPurchaseRateRupees] = useState('');
  const [sellingRateRupees, setSellingRateRupees] = useState('');

  if (!isMasterModalOpen) return null;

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

  const handleSubmitLedger = async (e: React.FormEvent) => {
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

  const handleSubmitStockItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      alert('Please enter a stock item name');
      return;
    }

    const unit = units.find(u => u.id === unitId);
    const qty = parseFloat(openingQty) || 0;
    const purRatePaise = rupeesToPaise(purchaseRateRupees || 0);
    const sellRatePaise = rupeesToPaise(sellingRateRupees || 0);

    const newItem: StockItem = {
      id: generateId('item'),
      companyId: activeCompany?.id || '',
      name: itemName.trim(),
      alias: alias.trim() || undefined,
      unitId,
      unitSymbol: unit?.symbol || 'Pcs',
      hsnCode: hsnCode.trim() || '8471',
      gstRatePercent: gstRate,
      openingQty: qty,
      openingRatePaise: purRatePaise,
      openingValuePaise: Math.round(qty * purRatePaise),
      currentQty: qty,
      standardPurchasePricePaise: purRatePaise,
      standardSellingPricePaise: sellRatePaise
    };

    await saveStockItem(newItem);
    if (onSuccess) {
      onSuccess(newItem.id, newItem.name, 'stockItem');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-[#10243C] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-[#1B3A5B] px-4 py-3 border-b border-[#2C4F76] flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="font-mono text-xs bg-[#F7B500] text-slate-950 px-1.5 py-0.5 rounded font-extrabold">
              Alt + C
            </span>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
              Quick Master Creation
            </h2>
          </div>

          <div className="flex items-center space-x-1">
            <div className="flex bg-[#0F2236] p-0.5 rounded border border-[#2C4F76] mr-2">
              <button
                type="button"
                onClick={() => setActiveTab('ledger')}
                className={`px-3 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'ledger' ? 'bg-[#F7B500] text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Book className="w-3 h-3" />
                <span>Ledger</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('stockItem')}
                className={`px-3 py-1 rounded text-xs font-semibold flex items-center space-x-1 ${
                  activeTab === 'stockItem' ? 'bg-[#F7B500] text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Box className="w-3 h-3" />
                <span>Stock Item</span>
              </button>
            </div>

            <button
              onClick={closeMasterModal}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body Form */}
        <div className="p-5 max-h-[75vh] overflow-y-auto">
          {activeTab === 'ledger' ? (
            <form onSubmit={handleSubmitLedger} className="space-y-4">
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
                  onClick={closeMasterModal}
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
          ) : (
            <form onSubmit={handleSubmitStockItem} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-amber-300 font-mono mb-1">
                  Stock Item Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Lenovo ThinkPad T14 Laptop"
                  className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-2 text-sm text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    HSN / SAC Code
                  </label>
                  <input
                    type="text"
                    value={hsnCode}
                    onChange={(e) => setHsnCode(e.target.value)}
                    placeholder="8471"
                    className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Unit of Measurement
                  </label>
                  <select
                    value={unitId}
                    onChange={(e) => setUnitId(e.target.value)}
                    className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Applicable GST Rate (%)
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[0, 5, 12, 18, 28].map((rate) => (
                    <button
                      type="button"
                      key={rate}
                      onClick={() => setGstRate(rate)}
                      className={`py-1.5 rounded text-xs font-mono font-bold border ${
                        gstRate === rate
                          ? 'bg-[#F7B500] text-slate-950 border-[#F7B500]'
                          : 'bg-[#0B1A2C] text-slate-300 border-[#2C4F76] hover:bg-[#16385F]'
                      }`}
                    >
                      {rate}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Opening Qty
                  </label>
                  <input
                    type="number"
                    value={openingQty}
                    onChange={(e) => setOpeningQty(e.target.value)}
                    placeholder="0"
                    className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Purchase Rate (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={purchaseRateRupees}
                    onChange={(e) => setPurchaseRateRupees(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Selling Rate (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={sellingRateRupees}
                    onChange={(e) => setSellingRateRupees(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#0B1A2C] border border-[#2C4F76] focus:border-[#F7B500] rounded px-3 py-1.5 text-xs font-mono text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-[#1C3E60]">
                <button
                  type="button"
                  onClick={closeMasterModal}
                  className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Cancel (Esc)
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded bg-[#107C41] hover:bg-[#149950] text-white text-xs font-bold flex items-center space-x-1.5 shadow-md"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Stock Item</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
