import { useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Voucher, VoucherType, VoucherEntry, StockEntry } from '../../types';
import { rupeesToPaise, generateId, formatPaise } from '../../utils/formatters';
import { validateDoubleEntry, calculateGst } from '../../services/accounting';
import { recalculateStockVoucherEntries } from './voucherTaxRecalculator';

export function useVoucherForm(
  _initialType?: VoucherType, 
  _editingVoucher?: Voucher | null, 
  onClose?: () => void
) {
  const { 
    activeCompany, 
    ledgers, 
    stockItems, 
    vouchers,
    saveVoucher, 
    isVisualMode,
    setIsVisualMode,
    openMasterModal,
    voucherDraft,
    forceCloseVoucherTab,
    closeVoucherModal
  } = useApp();

  const { draft, updateDraft } = voucherDraft;
  const {
    activeType,
    voucherDate,
    voucherNumber,
    referenceNo,
    narration,
    partyLedgerId,
    isInterState,
    entries,
    stockEntries,
    givingLedgerId,
    receivingLedgerId,
    visualAmountRupees
  } = draft;

  // The voucher number shown here is only a PREVIEW. The posting engine assigns
  // the real, sequential number inside the save transaction (series:getNext
  // peeks at what it will be, so the screen never invents a number).
  const autoNumberRef = useRef<string>('');

  useEffect(() => {
    if (draft.editingVoucherId) return;

    const db = (window as any).lekhaDb;
    if (!db?.query) return;

    let cancelled = false;
    db.query('series:getNext', { voucherType: activeType, voucherDate })
      .then((res: any) => {
        if (cancelled || !res?.voucherNumber) return;
        // Never overwrite a number the user typed by hand.
        if (voucherNumber && voucherNumber !== autoNumberRef.current) return;
        autoNumberRef.current = res.voucherNumber;
        voucherDraft.setDraft((prev) => ({ ...prev, voucherNumber: res.voucherNumber }));
      })
      .catch((err: any) => {
        console.error('Could not read the next voucher number from the engine:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [activeType, voucherDate, draft.editingVoucherId]);

  // Inter-state detection based on selected party
  useEffect(() => {
    if (!partyLedgerId) return;
    const party = ledgers.find((l) => l.id === partyLedgerId);
    if (party) {
      const companyCode = activeCompany?.stateCode || '27';
      const partyCode = party.stateCode || (party.gstin ? party.gstin.substring(0, 2) : companyCode);
      const isInter = partyCode !== companyCode;
      if (isInter !== isInterState) {
        updateDraft({ isInterState: isInter });
      }
    }
  }, [partyLedgerId, activeCompany, ledgers, isInterState]);

  // Recalculate entries for Sales / Purchase whenever stock entries change
  useEffect(() => {
    const updated = recalculateStockVoucherEntries(activeType, stockEntries, partyLedgerId, isInterState, ledgers);
    if (updated) {
      updateDraft({ entries: updated });
    }
  }, [stockEntries, activeType, partyLedgerId, isInterState, ledgers]);

  const syncVisualToEntries = (amtStr: string, givingId: string, receivingId: string) => {
    const paise = rupeesToPaise(amtStr || 0);
    const givingLed = ledgers.find((l) => l.id === givingId);
    const recLed = ledgers.find((l) => l.id === receivingId);

    if (givingLed && recLed) {
      updateDraft({
        givingLedgerId: givingId,
        receivingLedgerId: receivingId,
        visualAmountRupees: amtStr,
        entries: [
          { id: generateId('ve'), ledgerId: receivingId, ledgerName: recLed.name, type: 'Dr', amountPaise: paise },
          { id: generateId('ve'), ledgerId: givingId, ledgerName: givingLed.name, type: 'Cr', amountPaise: paise }
        ]
      });
    }
  };

  const handleAddStockItem = (itemId: string) => {
    const item = stockItems.find((i) => i.id === itemId);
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

    updateDraft({
      stockEntries: [...stockEntries, newStockEntry]
    });
  };

  const handleUpdateStockEntry = (index: number, updates: Partial<StockEntry>) => {
    const updated = [...stockEntries];
    const current = { ...updated[index], ...updates };

    const qtyMilli = updates.qtyMilli !== undefined ? updates.qtyMilli : Math.round((current.qty || 0) * 1000);
    const ratePaise = current.ratePaise || 0;
    current.qtyMilli = qtyMilli;
    current.qty = qtyMilli / 1000;
    current.amountPaise = Math.round((qtyMilli * ratePaise) / 1000);

    const tax = calculateGst(current.amountPaise, current.gstRatePercent, isInterState);
    current.cgstPaise = tax.cgstPaise;
    current.sgstPaise = tax.sgstPaise;
    current.igstPaise = tax.igstPaise;
    current.totalPaise = tax.grandTotalPaise;

    updated[index] = current;
    updateDraft({ stockEntries: updated });
  };

  const handleRemoveStockEntry = (index: number) => {
    updateDraft({
      stockEntries: stockEntries.filter((_, idx) => idx !== index)
    });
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

    const party = ledgers.find((l) => l.id === partyLedgerId);

    const newVoucher: Voucher = {
      id: draft.editingVoucherId || generateId('vch'),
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
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    await saveVoucher(newVoucher);
    updateDraft({ isDirty: false });
    voucherDraft.setShowSavedPrompt(true);
  };

  const changeVoucherType = (vt: VoucherType) => {
    // Clear the preview; the engine-driven effect fetches the next number for
    // the new voucher type and the current date.
    updateDraft({
      activeType: vt,
      voucherNumber: ''
    });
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
    setVoucherDate: (d: string) => updateDraft({ voucherDate: d }),
    voucherNumber,
    setVoucherNumber: (n: string) => updateDraft({ voucherNumber: n }),
    referenceNo,
    setReferenceNo: (r: string) => updateDraft({ referenceNo: r }),
    narration,
    setNarration: (nr: string) => updateDraft({ narration: nr }),
    partyLedgerId,
    setPartyLedgerId: (p: string) => updateDraft({ partyLedgerId: p }),
    isInterState,
    entries,
    setEntries: (e: VoucherEntry[]) => updateDraft({ entries: e }),
    stockEntries,
    givingLedgerId,
    setGivingLedgerId: (g: string) => updateDraft({ givingLedgerId: g }),
    receivingLedgerId,
    setReceivingLedgerId: (r: string) => updateDraft({ receivingLedgerId: r }),
    visualAmountRupees,
    setVisualAmountRupees: (v: string) => updateDraft({ visualAmountRupees: v }),
    syncVisualToEntries,
    handleAddStockItem,
    handleUpdateStockEntry,
    handleRemoveStockEntry,
    validation,
    handleSave,
    onClose: onClose || closeVoucherModal,
    forceCloseVoucherTab,
    voucherDraft
  };
}

export type VoucherFormReturn = ReturnType<typeof useVoucherForm>;
