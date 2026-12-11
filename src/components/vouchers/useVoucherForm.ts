import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Voucher,
  VoucherType,
  VoucherEntry,
  StockEntry,
  VoucherBillRef,
  VoucherCharge,
  VoucherCostCentreAlloc,
} from '../../types';
import { rupeesToPaise, generateId } from '../../utils/formatters';
import { validateDoubleEntry } from '../../services/accounting';
import { recalculateStockVoucherEntries, RoundOffMethod } from './voucherTaxRecalculator';
import {
  detectRevenueLedgerId,
  extractImportedTaxSummary,
  resolvePartyInterState,
  swapRevenueLedgerInEntries,
} from './voucherImportedTaxHelper';
import { buildVoucherStockHandlers } from './useVoucherStockHandlers';
import { computeUpdatedStockEntry } from './voucherExtrasHelpers';
import { useVoucherControls } from './voucherControlChecks';
import { useVoucherNumberPreview } from './useVoucherNumberPreview';
import { executeVoucherSaveFlow } from './useVoucherSaveFlow';
import { executeVoucherTypeSwitch } from './useVoucherTypeSwitch';

export function useVoucherForm(
  _initialType?: VoucherType,
  _editingVoucher?: Voucher | null,
  onClose?: () => void,
) {
  const {
    activeCompany,
    ledgers,
    groups,
    godowns,
    stockItems,
    vouchers,
    saveVoucher,
    deleteVoucher,
    openVoucherModal,
    isVisualMode,
    setIsVisualMode,
    pluginSettings,
    openMasterModal,
    voucherDraft,
    forceCloseVoucherTab,
    closeVoucherModal,
  } = useApp();

  const { draft, updateDraft } = voucherDraft;
  const {
    activeType, voucherDate, voucherNumber, referenceNo, narration,
    partyLedgerId, salesLedgerId, sourceVoucherId, transporterId,
    vehicleNumber, distanceKm, ewayBillNo, currencyCode,
    exchangeRatePaise, foreignTotalCents, isInterState, isTaxInclusive,
    isReverseCharge, entries, stockEntries, billReferences, charges,
    costCentres, tdsDeduction, roundOffMethod, roundOffLedgerId,
    roundOffPaise, invoiceMode, isOptional, isPostDated, instrumentType,
    chequeDate, bankName, acPayee, givingLedgerId, receivingLedgerId,
    visualAmountRupees, isDisplayMode,
  } = draft;

  const controls = useVoucherControls();
  useVoucherNumberPreview(activeType, voucherDate, voucherNumber, draft.editingVoucherId, voucherDraft);
  const needsRecalcRef = useRef(false);

  useEffect(() => {
    needsRecalcRef.current = false;
  }, [draft.editingVoucherId, activeType]);

  const effectiveSalesLedgerId = useMemo(
    () => salesLedgerId || detectRevenueLedgerId(activeType, entries, partyLedgerId, ledgers, groups),
    [salesLedgerId, activeType, entries, partyLedgerId, ledgers, groups],
  );

  const importedTaxSummary = useMemo(
    () => extractImportedTaxSummary(activeType, entries, stockEntries, ledgers),
    [activeType, entries, stockEntries, ledgers],
  );

  useEffect(() => {
    if (!needsRecalcRef.current) return;
    needsRecalcRef.current = false;
    if (isDisplayMode) return;
    const allItemsZeroRate = stockEntries.length > 0 && stockEntries.every((se) => (se.gstRatePercent || 0) === 0);
    const slabToPreserve = allItemsZeroRate ? importedTaxSummary?.inferredSlabPercent : null;
    const effectiveStock = slabToPreserve
      ? stockEntries.map((se) => computeUpdatedStockEntry(se, { gstRatePercent: slabToPreserve }, isInterState))
      : stockEntries;
    const result = recalculateStockVoucherEntries(
      activeType, effectiveStock, partyLedgerId, isInterState, ledgers, charges,
      roundOffMethod, roundOffLedgerId, isReverseCharge, tdsDeduction, effectiveSalesLedgerId,
    );
    if (result) {
      updateDraft({
        ...(slabToPreserve ? { stockEntries: effectiveStock } : {}),
        entries: result.entries,
        roundOffPaise: result.roundOffPaise,
      });
    }
  }, [stockEntries, activeType, partyLedgerId, effectiveSalesLedgerId, isInterState, isReverseCharge, tdsDeduction, ledgers, invoiceMode, charges, roundOffMethod, roundOffLedgerId, isDisplayMode, importedTaxSummary]);

  const syncVisualToEntries = (
    amtStr: string, givingId: string, receivingId: string,
    fallbackGivingName?: string, fallbackReceivingName?: string,
  ) => {
    const paise = rupeesToPaise(amtStr || 0);
    const givingLed = ledgers.find((l) => l.id === givingId) || (givingId && fallbackGivingName ? { id: givingId, name: fallbackGivingName } : null);
    const recLed = ledgers.find((l) => l.id === receivingId) || (receivingId && fallbackReceivingName ? { id: receivingId, name: fallbackReceivingName } : null);
    if (givingLed && recLed) {
      updateDraft({
        givingLedgerId: givingId,
        receivingLedgerId: receivingId,
        visualAmountRupees: amtStr,
        entries: [
          { id: generateId('ve'), ledgerId: receivingId, ledgerName: recLed.name, type: 'Dr', amountPaise: paise },
          { id: generateId('ve'), ledgerId: givingId, ledgerName: givingLed.name, type: 'Cr', amountPaise: paise },
        ],
      });
    }
  };

  const setPartyLedgerIdWithState = (nextPartyId: string) => {
    if (nextPartyId === partyLedgerId) return;
    const nextInter = resolvePartyInterState(ledgers.find((l) => l.id === nextPartyId), activeCompany?.stateCode, isInterState);
    needsRecalcRef.current = true;
    updateDraft({
      partyLedgerId: nextPartyId,
      isInterState: nextInter,
      stockEntries: nextInter !== isInterState ? stockEntries.map((se) => computeUpdatedStockEntry(se, {}, nextInter)) : stockEntries,
    });
  };

  const setSalesLedgerId = (nextSalesId: string) => {
    if (nextSalesId === effectiveSalesLedgerId) return;
    const nextLedger = ledgers.find((l) => l.id === nextSalesId);
    if (!nextLedger) return;
    if (importedTaxSummary) {
      updateDraft({
        salesLedgerId: nextSalesId,
        entries: swapRevenueLedgerInEntries(entries, activeType, effectiveSalesLedgerId, nextLedger, partyLedgerId),
      });
      return;
    }
    needsRecalcRef.current = true;
    updateDraft({ salesLedgerId: nextSalesId });
  };

  const stockHandlers = buildVoucherStockHandlers({
    activeType, stockEntries, stockItems, godowns: godowns || [],
    isInterState, isTaxInclusive, needsRecalcRef, updateDraft,
  });

  const validation = validateDoubleEntry(entries);

  const handleSave = () =>
    executeVoucherSaveFlow({
      draft, validation, activeCompany, ledgers, groups: groups || [],
      vouchers, pluginSettings, saveVoucher, controls, voucherDraft,
    });

  const changeVoucherType = (vt: VoucherType) => {
    needsRecalcRef.current = false;
    void executeVoucherTypeSwitch({
      nextType: vt,
      stockEntries,
      entries,
      isDirty: Boolean(draft.isDirty),
      updateDraft,
    });
  };

  const lastSameTypeNarration =
    vouchers.find((v) => v.voucherType === activeType && Boolean(v.narration?.trim()))?.narration || '';

  return {
    activeCompany, ledgers, groups: groups || [], godowns: godowns || [], stockItems, vouchers,
    isVisualMode, setIsVisualMode, openMasterModal, openVoucherModal, deleteVoucher,
    activeType, changeVoucherType, voucherDate,
    setVoucherDate: (d: string) => updateDraft({ voucherDate: d }),
    voucherNumber, setVoucherNumber: (n: string) => updateDraft({ voucherNumber: n }),
    referenceNo, setReferenceNo: (r: string) => updateDraft({ referenceNo: r }),
    narration, setNarration: (nr: string) => updateDraft({ narration: nr }),
    lastSameTypeNarration,
    invoiceMode, setInvoiceMode: (m: 'item' | 'accounting') => updateDraft({ invoiceMode: m }),
    isOptional, setIsOptional: (o: boolean) => updateDraft({ isOptional: o }),
    isPostDated, setIsPostDated: (p: boolean) => updateDraft({ isPostDated: p }),
    instrumentType, setInstrumentType: (t: 'Cash' | 'Cheque' | 'NEFT' | 'UPI' | 'RTGS') => updateDraft({ instrumentType: t }),
    chequeDate, setChequeDate: (d: string) => updateDraft({ chequeDate: d }),
    bankName, setBankName: (b: string) => updateDraft({ bankName: b }),
    acPayee, setAcPayee: (a: boolean) => updateDraft({ acPayee: a }),
    sourceVoucherId, setSourceVoucherId: (id?: string) => updateDraft({ sourceVoucherId: id }),
    transporterId, setTransporterId: (t: string) => updateDraft({ transporterId: t }),
    vehicleNumber, setVehicleNumber: (v: string) => updateDraft({ vehicleNumber: v }),
    distanceKm, setDistanceKm: (d: string) => updateDraft({ distanceKm: d }),
    ewayBillNo, setEwayBillNo: (e: string) => updateDraft({ ewayBillNo: e }),
    currencyCode, setCurrencyCode: (c: string) => updateDraft({ currencyCode: c }),
    exchangeRatePaise, setExchangeRatePaise: (r: number) => updateDraft({ exchangeRatePaise: r }),
    foreignTotalCents, setForeignTotalCents: (f: number) => updateDraft({ foreignTotalCents: f }),
    isInterState, setIsInterState: stockHandlers.setIsInterStateAndRecalc,
    isTaxInclusive, setIsTaxInclusive: stockHandlers.setIsTaxInclusiveAndRecalc,
    isReverseCharge, setIsReverseCharge: (rcm: boolean) => { needsRecalcRef.current = true; updateDraft({ isReverseCharge: rcm }); },
    partyLedgerId, setPartyLedgerId: setPartyLedgerIdWithState,
    salesLedgerId: effectiveSalesLedgerId, setSalesLedgerId,
    entries, setEntries: (e: VoucherEntry[]) => updateDraft({ entries: e }),
    stockEntries, setStockEntries: (se: StockEntry[]) => { needsRecalcRef.current = true; updateDraft({ stockEntries: se }); },
    billReferences, setBillReferences: (b: VoucherBillRef[]) => updateDraft({ billReferences: b }),
    charges, setCharges: (c: VoucherCharge[]) => { needsRecalcRef.current = true; updateDraft({ charges: c }); },
    costCentres, setCostCentres: (cc: VoucherCostCentreAlloc[]) => updateDraft({ costCentres: cc }),
    tdsDeduction, setTdsDeduction: (tds: any) => { needsRecalcRef.current = true; updateDraft({ tdsDeduction: tds }); },
    roundOffMethod, setRoundOffMethod: (m: RoundOffMethod) => { needsRecalcRef.current = true; updateDraft({ roundOffMethod: m }); },
    roundOffLedgerId, setRoundOffLedgerId: (id: string) => { needsRecalcRef.current = true; updateDraft({ roundOffLedgerId: id }); },
    roundOffPaise, editingVoucherId: draft.editingVoucherId,
    isDisplayMode, setDisplayMode: voucherDraft.setDisplayMode,
    importedTaxSummary, applyInferredGstSlab: stockHandlers.applyInferredGstSlab,
    givingLedgerId, setGivingLedgerId: (g: string) => updateDraft({ givingLedgerId: g }),
    receivingLedgerId, setReceivingLedgerId: (r: string) => updateDraft({ receivingLedgerId: r }),
    visualAmountRupees, setVisualAmountRupees: (v: string) => updateDraft({ visualAmountRupees: v }),
    syncVisualToEntries,
    handleAddStockItem: stockHandlers.handleAddStockItem,
    handleUpdateStockEntry: stockHandlers.handleUpdateStockEntry,
    handleRemoveStockEntry: stockHandlers.handleRemoveStockEntry,
    validation, handleSave, onClose: onClose || closeVoucherModal,
    pendingControlIssues: controls.pendingControlIssues,
    hasBlockingControlIssue: controls.hasBlockingIssue,
    confirmControlOverride: controls.confirmControlOverride,
    dismissControlIssues: controls.dismissControlIssues,
    forceCloseVoucherTab, autoNarrationEnabled: pluginSettings?.autoNarration !== false, voucherDraft,
  };
}

export type VoucherFormReturn = ReturnType<typeof useVoucherForm>;
