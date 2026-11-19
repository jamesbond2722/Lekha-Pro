import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Voucher, 
  VoucherType, 
  VoucherEntry, 
  StockEntry, 
  INDIAN_STATES 
} from '../../types';
import { 
  formatPaise, 
  rupeesToPaise, 
  paiseToRupees, 
  generateId, 
  numberToIndianWords, 
  formatDateToDisplay 
} from '../../utils/formatters';
import { validateDoubleEntry, calculateGst } from '../../services/accounting';
import { InlineMasterModal } from '../masters/InlineMasterModal';
import { 
  X, 
  Check, 
  Plus, 
  Trash2, 
  AlertCircle, 
  CheckCircle2, 
  ArrowLeftRight, 
  ShoppingBag, 
  ShoppingCart, 
  ArrowDownLeft, 
  ArrowUpRight, 
  FileText, 
  Scale, 
  Sparkles,
  Search
} from 'lucide-react';

export const VoucherModal: React.FC = () => {
  const { 
    isVoucherModalOpen, 
    voucherModalType, 
    editingVoucher, 
    closeVoucherModal, 
    activeCompany, 
    ledgers, 
    stockItems, 
    pluginSettings, 
    saveVoucher, 
    isVisualMode,
    setIsVisualMode,
    openMasterModal,
    currentDate
  } = useApp();

  if (!isVoucherModalOpen) return null;

  return (
    <VoucherModalInner 
      voucherType={voucherModalType}
      editingVoucher={editingVoucher}
      onClose={closeVoucherModal}
    />
  );
};

const VoucherModalInner: React.FC<{
  voucherType: VoucherType;
  editingVoucher: Voucher | null;
  onClose: () => void;
}> = ({ voucherType: initialType, editingVoucher, onClose }) => {
  const { 
    activeCompany, 
    ledgers, 
    stockItems, 
    pluginSettings, 
    saveVoucher, 
    isVisualMode,
    setIsVisualMode,
    openMasterModal,
    currentDate
  } = useApp();

  const [activeType, setActiveType] = useState<VoucherType>(initialType);
  const [voucherDate, setVoucherDate] = useState<string>(editingVoucher?.date || currentDate);
  const [voucherNumber, setVoucherNumber] = useState<string>(
    editingVoucher?.voucherNumber || `${activeType.substring(0, 3).toUpperCase()}/24-25/${Math.floor(100 + Math.random() * 900)}`
  );
  const [referenceNo, setReferenceNo] = useState<string>(editingVoucher?.referenceNo || '');
  const [narration, setNarration] = useState<string>(editingVoucher?.narration || '');

  // Party state for Sales & Purchase
  const [partyLedgerId, setPartyLedgerId] = useState<string>(
    editingVoucher?.partyLedgerId || (activeType === 'Sales' ? 'led_debtor_sunrise' : activeType === 'Purchase' ? 'led_creditor_bharat' : '')
  );
  const [isInterState, setIsInterState] = useState<boolean>(editingVoucher?.isInterState ?? false);

  // Classic Table Dr/Cr entries
  const [entries, setEntries] = useState<VoucherEntry[]>(
    editingVoucher?.entries && editingVoucher.entries.length > 0
      ? editingVoucher.entries
      : [
          { id: generateId('ve'), ledgerId: ledgers[0]?.id || '', ledgerName: ledgers[0]?.name || '', type: 'Dr', amountPaise: 0 },
          { id: generateId('ve'), ledgerId: ledgers[1]?.id || '', ledgerName: ledgers[1]?.name || '', type: 'Cr', amountPaise: 0 }
        ]
  );

  // Stock entries for Sales (F8) and Purchase (F9)
  const [stockEntries, setStockEntries] = useState<StockEntry[]>(
    editingVoucher?.stockEntries && editingVoucher.stockEntries.length > 0
      ? editingVoucher.stockEntries
      : []
  );

  // Visual Mode Helper States (for Payment/Receipt/Contra)
  const [givingLedgerId, setGivingLedgerId] = useState<string>('led_hdfc_bank');
  const [receivingLedgerId, setReceivingLedgerId] = useState<string>('led_office_rent');
  const [visualAmountRupees, setVisualAmountRupees] = useState<string>('');

  // Update inter-state flag whenever party changes
  useEffect(() => {
    if (!partyLedgerId) return;
    const party = ledgers.find(l => l.id === partyLedgerId);
    if (party) {
      const companyCode = activeCompany?.stateCode || '27';
      const partyCode = party.stateCode || (party.gstin ? party.gstin.substring(0, 2) : companyCode);
      const inter = partyCode !== companyCode;
      setIsInterState(inter);
    }
  }, [partyLedgerId, activeCompany, ledgers]);

  // Recalculate Sales/Purchase entries whenever stock entries or tax changes
  useEffect(() => {
    if (activeType !== 'Sales' && activeType !== 'Purchase') return;
    if (stockEntries.length === 0) return;

    let subtotalPaise = 0;
    let cgstPaise = 0;
    let sgstPaise = 0;
    let igstPaise = 0;

    for (const se of stockEntries) {
      subtotalPaise += se.amountPaise;
      cgstPaise += se.cgstPaise;
      sgstPaise += se.sgstPaise;
      igstPaise += se.igstPaise;
    }

    const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
    const grandTotalPaise = subtotalPaise + totalTaxPaise;

    const party = ledgers.find(l => l.id === partyLedgerId);
    const partyName = party?.name || 'Party A/c';

    if (activeType === 'Sales') {
      const salesAccountName = isInterState ? 'Sales Accounts - Interstate @ 18%' : 'Sales Accounts - Local @ 18%';
      const salesLedger = ledgers.find(l => l.name === salesAccountName) || ledgers.find(l => l.groupId === 'grp_sales_accounts') || ledgers[0];

      const newEntries: VoucherEntry[] = [
        {
          id: generateId('ve'),
          ledgerId: partyLedgerId,
          ledgerName: partyName,
          type: 'Dr',
          amountPaise: grandTotalPaise
        },
        {
          id: generateId('ve'),
          ledgerId: salesLedger?.id || 'led_sales',
          ledgerName: salesLedger?.name || salesAccountName,
          type: 'Cr',
          amountPaise: subtotalPaise
        }
      ];

      if (isInterState && igstPaise > 0) {
        const igstLedger = ledgers.find(l => l.id === 'led_igst') || ledgers[0];
        newEntries.push({
          id: generateId('ve'),
          ledgerId: igstLedger.id,
          ledgerName: igstLedger.name,
          type: 'Cr',
          amountPaise: igstPaise
        });
      } else {
        if (cgstPaise > 0) {
          const cgstLedger = ledgers.find(l => l.id === 'led_cgst') || ledgers[0];
          newEntries.push({
            id: generateId('ve'),
            ledgerId: cgstLedger.id,
            ledgerName: cgstLedger.name,
            type: 'Cr',
            amountPaise: cgstPaise
          });
        }
        if (sgstPaise > 0) {
          const sgstLedger = ledgers.find(l => l.id === 'led_sgst') || ledgers[0];
          newEntries.push({
            id: generateId('ve'),
            ledgerId: sgstLedger.id,
            ledgerName: sgstLedger.name,
            type: 'Cr',
            amountPaise: sgstPaise
          });
        }
      }

      setEntries(newEntries);
    } else if (activeType === 'Purchase') {
      const purAccountName = isInterState ? 'Purchase Accounts - Interstate @ 18%' : 'Purchase Accounts - Local @ 18%';
      const purLedger = ledgers.find(l => l.name === purAccountName) || ledgers.find(l => l.groupId === 'grp_purchase_accounts') || ledgers[0];

      const newEntries: VoucherEntry[] = [
        {
          id: generateId('ve'),
          ledgerId: purLedger?.id || 'led_purchase',
          ledgerName: purLedger?.name || purAccountName,
          type: 'Dr',
          amountPaise: subtotalPaise
        }
      ];

      if (isInterState && igstPaise > 0) {
        const igstLedger = ledgers.find(l => l.id === 'led_igst') || ledgers[0];
        newEntries.push({
          id: generateId('ve'),
          ledgerId: igstLedger.id,
          ledgerName: igstLedger.name,
          type: 'Dr',
          amountPaise: igstPaise
        });
      } else {
        if (cgstPaise > 0) {
          const cgstLedger = ledgers.find(l => l.id === 'led_cgst') || ledgers[0];
          newEntries.push({
            id: generateId('ve'),
            ledgerId: cgstLedger.id,
            ledgerName: cgstLedger.name,
            type: 'Dr',
            amountPaise: cgstPaise
          });
        }
        if (sgstPaise > 0) {
          const sgstLedger = ledgers.find(l => l.id === 'led_sgst') || ledgers[0];
          newEntries.push({
            id: generateId('ve'),
            ledgerId: sgstLedger.id,
            ledgerName: sgstLedger.name,
            type: 'Dr',
            amountPaise: sgstPaise
          });
        }
      }

      newEntries.push({
        id: generateId('ve'),
        ledgerId: partyLedgerId,
        ledgerName: partyName,
        type: 'Cr',
        amountPaise: grandTotalPaise
      });

      setEntries(newEntries);
    }
  }, [stockEntries, activeType, partyLedgerId, isInterState]);

  // Synchronize visual mode inputs into double-entry table for Payment/Receipt/Contra
  const syncVisualToEntries = (amtStr: string, givingId: string, receivingId: string) => {
    const paise = rupeesToPaise(amtStr || 0);
    const givingLed = ledgers.find(l => l.id === givingId);
    const recLed = ledgers.find(l => l.id === receivingId);

    if (givingLed && recLed) {
      setEntries([
        {
          id: generateId('ve'),
          ledgerId: receivingId,
          ledgerName: recLed.name,
          type: 'Dr',
          amountPaise: paise
        },
        {
          id: generateId('ve'),
          ledgerId: givingId,
          ledgerName: givingLed.name,
          type: 'Cr',
          amountPaise: paise
        }
      ]);
    }
  };

  // Stock Item handlers
  const handleAddStockItem = (itemId: string) => {
    const item = stockItems.find(i => i.id === itemId);
    if (!item) return;

    const qty = 1;
    const ratePaise = activeType === 'Sales' ? item.standardSellingPricePaise : item.standardPurchasePricePaise;
    const amountPaise = qty * ratePaise;
    const tax = calculateGst(amountPaise, item.gstRatePercent, isInterState);

    const newStockEntry: StockEntry = {
      id: generateId('se'),
      itemId: item.id,
      itemName: item.name,
      hsnCode: item.hsnCode,
      qty,
      unitSymbol: item.unitSymbol,
      ratePaise,
      amountPaise,
      gstRatePercent: item.gstRatePercent,
      cgstPaise: tax.cgstPaise,
      sgstPaise: tax.sgstPaise,
      igstPaise: tax.igstPaise,
      totalPaise: tax.grandTotalPaise,
      weightKg: 1
    };

    setStockEntries([...stockEntries, newStockEntry]);
  };

  const handleUpdateStockEntry = (index: number, updates: Partial<StockEntry>) => {
    const updated = [...stockEntries];
    const current = { ...updated[index], ...updates };

    const qty = current.qty || 0;
    const ratePaise = current.ratePaise || 0;
    current.amountPaise = Math.round(qty * ratePaise);

    const tax = calculateGst(current.amountPaise, current.gstRatePercent, isInterState);
    current.cgstPaise = tax.cgstPaise;
    current.sgstPaise = tax.sgstPaise;
    current.igstPaise = tax.igstPaise;
    current.totalPaise = tax.grandTotalPaise;

    updated[index] = current;
    setStockEntries(updated);
  };

  const handleRemoveStockEntry = (index: number) => {
    const updated = stockEntries.filter((_, idx) => idx !== index);
    setStockEntries(updated);
  };

  // Double-Entry Verification
  const validation = validateDoubleEntry(entries);

  // Save handler
  const handleSave = async () => {
    if (!validation.isBalanced) {
      alert(`Double-entry unbalanced! Debits: ${formatPaise(validation.totalDrPaise)} vs Credits: ${formatPaise(validation.totalCrPaise)}. Difference: ${formatPaise(validation.diffPaise)}`);
      return;
    }

    if (validation.totalDrPaise === 0) {
      alert('Voucher amount cannot be zero.');
      return;
    }

    let subtotalPaise = 0;
    let cgstTotalPaise = 0;
    let sgstTotalPaise = 0;
    let igstTotalPaise = 0;

    if (stockEntries.length > 0) {
      for (const se of stockEntries) {
        subtotalPaise += se.amountPaise;
        cgstTotalPaise += se.cgstPaise;
        sgstTotalPaise += se.sgstPaise;
        igstTotalPaise += se.igstPaise;
      }
    } else {
      subtotalPaise = validation.totalDrPaise;
    }

    const party = ledgers.find(l => l.id === partyLedgerId);

    const newVoucher: Voucher = {
      id: editingVoucher?.id || generateId('vch'),
      companyId: activeCompany?.id || '',
      voucherNumber: voucherNumber.trim(),
      voucherType: activeType,
      date: voucherDate,
      referenceNo: referenceNo.trim() || undefined,
      partyLedgerId: party?.id,
      partyName: party?.name,
      partyGstin: party?.gstin,
      partyState: party?.state,
      partyStateCode: party?.stateCode,
      isInterState,
      narration: narration.trim(),
      entries,
      stockEntries: stockEntries.length > 0 ? stockEntries : undefined,
      subtotalPaise,
      cgstTotalPaise,
      sgstTotalPaise,
      igstTotalPaise,
      roundOffPaise: 0,
      totalAmountPaise: validation.totalDrPaise,
      createdAt: editingVoucher?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await saveVoucher(newVoucher);
  };

  // Keyboard shortcut Ctrl+A to save inside modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        if (validation.isBalanced) {
          handleSave();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [validation, entries, stockEntries, voucherNumber, voucherDate, narration]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-[#0E2034] border-2 border-[#F7B500] rounded-xl shadow-2xl w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="bg-[#183556] px-4 py-2.5 border-b border-[#2C4F76] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-xs bg-[#F7B500] text-slate-950 px-2 py-0.5 rounded font-extrabold uppercase">
              {activeType} Voucher
            </span>
            <div className="text-sm font-bold text-white font-mono flex items-center space-x-2">
              <span>{activeCompany?.name}</span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Type selector pills */}
            <div className="hidden md:flex bg-[#0D2137] p-0.5 rounded border border-[#274B72]">
              {(['Contra', 'Payment', 'Receipt', 'Journal', 'Sales', 'Purchase'] as VoucherType[]).map((vt) => (
                <button
                  key={vt}
                  type="button"
                  onClick={() => {
                    setActiveType(vt);
                    setVoucherNumber(`${vt.substring(0, 3).toUpperCase()}/24-25/${Math.floor(100 + Math.random() * 900)}`);
                  }}
                  className={`px-2 py-1 rounded text-xs font-semibold transition ${
                    activeType === vt
                      ? 'bg-[#F7B500] text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {vt}
                </button>
              ))}
            </div>

            {/* Mode switch */}
            <button
              onClick={() => setIsVisualMode(!isVisualMode)}
              className="text-xs px-2.5 py-1 rounded bg-[#132A44] hover:bg-[#1A385C] border border-[#2C4F76] text-amber-300 font-mono font-medium"
            >
              Mode: {isVisualMode ? 'Visual' : 'Classic Dr/Cr'}
            </button>

            {/* Close */}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-[#254F7C]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Voucher Meta Strip: Voucher Number, Date, Reference */}
        <div className="bg-[#12273F] px-4 py-2 border-b border-[#203F64] grid grid-cols-2 md:grid-cols-4 gap-3 text-xs shrink-0">
          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase">Voucher No.</label>
            <input
              type="text"
              value={voucherNumber}
              onChange={(e) => setVoucherNumber(e.target.value)}
              className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs font-mono font-bold text-amber-300 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase">Voucher Date</label>
            <input
              type="date"
              value={voucherDate}
              onChange={(e) => setVoucherDate(e.target.value)}
              className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase">Ref / Bill No.</label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. PO-8891"
              className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-2 py-1 text-xs text-white focus:outline-none"
            />
          </div>

          {(activeType === 'Sales' || activeType === 'Purchase') && (
            <div>
              <label className="block text-[10px] font-mono text-slate-400 uppercase">Supply Type</label>
              <div className="flex items-center space-x-1 mt-1">
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${isInterState ? 'bg-purple-950 text-purple-300 border border-purple-800' : 'bg-emerald-950 text-emerald-300 border border-emerald-800'}`}>
                  {isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Voucher Main Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* SALES (F8) & PURCHASE (F9) INVENTORY ENTRY */}
          {(activeType === 'Sales' || activeType === 'Purchase') ? (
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
                      GSTIN: <span className="text-slate-200">{ledgers.find(l => l.id === partyLedgerId)?.gstin || 'Unregistered'}</span>
                    </div>
                    <div className="text-slate-400">
                      State: <span className="text-amber-400">{ledgers.find(l => l.id === partyLedgerId)?.state || 'Maharashtra'}</span>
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
                                min="1"
                                value={se.qty}
                                onChange={(e) => handleUpdateStockEntry(idx, { qty: parseFloat(e.target.value) || 0 })}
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
          ) : isVisualMode ? (
            /* BEGINNER VISUAL MODE (Contra, Payment, Receipt, Journal) */
            <div className="space-y-4">
              <div className="bg-[#12273F] p-4 rounded-lg border border-[#23456C]">
                <div className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-2 font-mono flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Beginner Visual Mode: Two-Box Money Movement</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                  {/* Giving / Credit / Out */}
                  <div className="bg-[#0D1D2E] p-4 rounded-lg border-2 border-rose-800/60 shadow-inner">
                    <div className="flex items-center justify-between pb-2 border-b border-rose-900/50">
                      <span className="text-xs font-bold uppercase text-rose-400 flex items-center gap-1.5">
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Giving / Credit (From Account)</span>
                      </span>
                      <span className="text-[10px] bg-rose-950 text-rose-300 px-1.5 py-0.5 rounded font-mono">
                        Credit (Cr)
                      </span>
                    </div>

                    <div className="mt-3">
                      <label className="block text-[11px] text-slate-400 mb-1">Select Source Account</label>
                      <select
                        value={givingLedgerId}
                        onChange={(e) => {
                          setGivingLedgerId(e.target.value);
                          syncVisualToEntries(visualAmountRupees, e.target.value, receivingLedgerId);
                        }}
                        className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs text-white focus:outline-none font-semibold"
                      >
                        {ledgers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.groupName || l.groupId})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quick chips */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {ledgers.filter(l => l.isBankOrCash).map(l => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setGivingLedgerId(l.id);
                            syncVisualToEntries(visualAmountRupees, l.id, receivingLedgerId);
                          }}
                          className={`text-[10px] px-2 py-1 rounded border transition ${
                            givingLedgerId === l.id
                              ? 'bg-rose-900 text-white border-rose-500 font-bold'
                              : 'bg-[#122A44] text-slate-300 border-[#22456C]'
                          }`}
                        >
                          {l.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Receiving / Debit / In */}
                  <div className="bg-[#0D1D2E] p-4 rounded-lg border-2 border-emerald-800/60 shadow-inner">
                    <div className="flex items-center justify-between pb-2 border-b border-emerald-900/50">
                      <span className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                        <ArrowDownLeft className="w-4 h-4" />
                        <span>Receiving / Debit (To Account)</span>
                      </span>
                      <span className="text-[10px] bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                        Debit (Dr)
                      </span>
                    </div>

                    <div className="mt-3">
                      <label className="block text-[11px] text-slate-400 mb-1">Select Destination Account</label>
                      <select
                        value={receivingLedgerId}
                        onChange={(e) => {
                          setReceivingLedgerId(e.target.value);
                          syncVisualToEntries(visualAmountRupees, givingLedgerId, e.target.value);
                        }}
                        className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-2 text-xs text-white focus:outline-none font-semibold"
                      >
                        {ledgers.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name} ({l.groupName || l.groupId})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quick chips */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {ledgers.filter(l => l.groupId.includes('expenses') || l.groupId.includes('debtors') || l.groupId.includes('creditors')).slice(0, 4).map(l => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => {
                            setReceivingLedgerId(l.id);
                            syncVisualToEntries(visualAmountRupees, givingLedgerId, l.id);
                          }}
                          className={`text-[10px] px-2 py-1 rounded border transition ${
                            receivingLedgerId === l.id
                              ? 'bg-emerald-900 text-white border-emerald-500 font-bold'
                              : 'bg-[#122A44] text-slate-300 border-[#22456C]'
                          }`}
                        >
                          {l.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Amount input for visual mode */}
                <div className="mt-4 bg-[#0B1A2C] p-3 rounded-lg border border-[#23456C] flex items-center space-x-3">
                  <div className="text-xs font-bold uppercase text-amber-300 font-mono">Amount (₹):</div>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Enter transaction amount"
                    value={visualAmountRupees}
                    onChange={(e) => {
                      setVisualAmountRupees(e.target.value);
                      syncVisualToEntries(e.target.value, givingLedgerId, receivingLedgerId);
                    }}
                    className="flex-1 bg-[#10243C] border border-[#2C4F76] rounded px-3 py-2 text-base font-mono font-bold text-white focus:outline-none focus:border-[#F7B500]"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* TALLY CLASSIC MODE DR/CR TABLE */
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
                              const led = ledgers.find(l => l.id === e.target.value);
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
          )}

          {/* Narration box */}
          <div className="bg-[#12273F] p-3 rounded-lg border border-[#23456C]">
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Narration (Notes / Remarks)
            </label>
            <input
              type="text"
              value={narration}
              onChange={(e) => setNarration(e.target.value)}
              placeholder="e.g. Being payment made against Invoice #..."
              className="w-full bg-[#0A1828] border border-[#2C4F76] rounded px-3 py-1.5 text-xs text-white focus:outline-none"
            />
          </div>

          {/* Amount in words banner */}
          <div className="text-xs text-slate-300 font-mono bg-[#0B1A2C] px-3 py-1.5 rounded border border-[#203F64] flex items-center justify-between">
            <span className="text-slate-400">Amount in Words:</span>
            <span className="font-semibold text-amber-300">{numberToIndianWords(validation.totalDrPaise)}</span>
          </div>
        </div>

        {/* STRICT DOUBLE-ENTRY ENFORCEMENT FOOTER */}
        <div className="bg-[#0B1A2C] border-t border-[#2C4F76] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          {/* Double-entry verification status banner */}
          <div className="flex items-center space-x-3">
            {validation.isBalanced ? (
              <div className="flex items-center space-x-2 text-emerald-400 bg-emerald-950/60 px-3 py-1.5 rounded border border-emerald-800 text-xs font-mono font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>
                  ✓ BALANCED: Dr {formatPaise(validation.totalDrPaise)} = Cr {formatPaise(validation.totalCrPaise)} (Diff: ₹0.00)
                </span>
              </div>
            ) : (
              <div className="flex items-center space-x-2 text-red-400 bg-red-950/60 px-3 py-1.5 rounded border border-red-800 text-xs font-mono font-semibold">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <span>
                  ✗ UNBALANCED: Dr {formatPaise(validation.totalDrPaise)} ≠ Cr {formatPaise(validation.totalCrPaise)} (Diff: {formatPaise(validation.diffPaise)})
                </span>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
            >
              Cancel (Esc)
            </button>

            <button
              type="button"
              disabled={!validation.isBalanced}
              onClick={handleSave}
              className={`px-5 py-2 rounded text-xs font-bold flex items-center space-x-1.5 shadow-lg transition ${
                validation.isBalanced
                  ? 'bg-[#107C41] hover:bg-[#149950] text-white cursor-pointer ring-2 ring-emerald-500/50'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed opacity-60'
              }`}
              title={validation.isBalanced ? 'Save Voucher (Ctrl+A)' : 'Voucher must be strictly balanced before saving'}
            >
              <Check className="w-4 h-4" />
              <span>Save Voucher (Ctrl+A)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
