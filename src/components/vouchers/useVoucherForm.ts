import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Voucher, VoucherType, VoucherEntry, StockEntry } from '../../types';
import { rupeesToPaise, generateId, formatPaise } from '../../utils/formatters';
import { validateDoubleEntry, calculateGst } from '../../services/accounting';
import { recalculateStockVoucherEntries } from './voucherTaxRecalculator';

export function useVoucherForm(
  initialType: VoucherType, 
  editingVoucher: Voucher | null, 
  onClose: () => void
) {
  const { 
    activeCompany, 
    ledgers, 
    stockItems, 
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

  const [partyLedgerId, setPartyLedgerId] = useState<string>(
    editingVoucher?.partyLedgerId || (activeType === 'Sales' ? 'led_debtor_sunrise' : activeType === 'Purchase' ? 'led_creditor_bharat' : '')
  );
  const [isInterState, setIsInterState] = useState<boolean>(editingVoucher?.isInterState ?? false);

  const [entries, setEntries] = useState<VoucherEntry[]>(
    editingVoucher?.entries && editingVoucher.entries.length > 0
      ? editingVoucher.entries
      : [
          { id: generateId('ve'), ledgerId: ledgers[0]?.id || '', ledgerName: ledgers[0]?.name || '', type: 'Dr', amountPaise: 0 },
          { id: generateId('ve'), ledgerId: ledgers[1]?.id || '', ledgerName: ledgers[1]?.name || '', type: 'Cr', amountPaise: 0 }
        ]
  );

  const [stockEntries, setStockEntries] = useState<StockEntry[]>(
    editingVoucher?.stockEntries && editingVoucher.stockEntries.length > 0
      ? editingVoucher.stockEntries
      : []
  );

  const [givingLedgerId, setGivingLedgerId] = useState<string>('led_hdfc_bank');
  const [receivingLedgerId, setReceivingLedgerId] = useState<string>('led_office_rent');
  const [visualAmountRupees, setVisualAmountRupees] = useState<string>('');

  useEffect(() => {
    if (!partyLedgerId) return;
    const party = ledgers.find(l => l.id === partyLedgerId);
    if (party) {
      const companyCode = activeCompany?.stateCode || '27';
      const partyCode = party.stateCode || (party.gstin ? party.gstin.substring(0, 2) : companyCode);
      setIsInterState(partyCode !== companyCode);
    }
  }, [partyLedgerId, activeCompany, ledgers]);

  useEffect(() => {
    const updated = recalculateStockVoucherEntries(activeType, stockEntries, partyLedgerId, isInterState, ledgers);
    if (updated) {
      setEntries(updated);
    }
  }, [stockEntries, activeType, partyLedgerId, isInterState, ledgers]);

  const syncVisualToEntries = (amtStr: string, givingId: string, receivingId: string) => {
    const paise = rupeesToPaise(amtStr || 0);
    const givingLed = ledgers.find(l => l.id === givingId);
    const recLed = ledgers.find(l => l.id === receivingId);

    if (givingLed && recLed) {
      setEntries([
        { id: generateId('ve'), ledgerId: receivingId, ledgerName: recLed.name, type: 'Dr', amountPaise: paise },
        { id: generateId('ve'), ledgerId: givingId, ledgerName: givingLed.name, type: 'Cr', amountPaise: paise }
      ]);
    }
  };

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
    setStockEntries(stockEntries.filter((_, idx) => idx !== index));
  };

  const validation = validateDoubleEntry(entries);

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

  const changeVoucherType = (vt: VoucherType) => {
    setActiveType(vt);
    setVoucherNumber(`${vt.substring(0, 3).toUpperCase()}/24-25/${Math.floor(100 + Math.random() * 900)}`);
  };

  return {
    activeCompany,
    ledgers,
    stockItems,
    isVisualMode,
    setIsVisualMode,
    openMasterModal,
    activeType,
    changeVoucherType,
    voucherDate,
    setVoucherDate,
    voucherNumber,
    setVoucherNumber,
    referenceNo,
    setReferenceNo,
    narration,
    setNarration,
    partyLedgerId,
    setPartyLedgerId,
    isInterState,
    entries,
    setEntries,
    stockEntries,
    givingLedgerId,
    setGivingLedgerId,
    receivingLedgerId,
    setReceivingLedgerId,
    visualAmountRupees,
    setVisualAmountRupees,
    syncVisualToEntries,
    handleAddStockItem,
    handleUpdateStockEntry,
    handleRemoveStockEntry,
    validation,
    handleSave,
    onClose
  };
}

export type VoucherFormReturn = ReturnType<typeof useVoucherForm>;
