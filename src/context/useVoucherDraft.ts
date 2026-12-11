import { useState } from 'react';
import {
  Voucher,
  VoucherType,
  VoucherEntry,
  StockEntry,
  VoucherBillRef,
  VoucherCharge,
  VoucherCostCentreAlloc
} from '../types';
import { generateId, getTodayIsoString } from '../utils/formatters';
import { sortEntriesDebitFirst } from '../components/vouchers/voucherGridHelpers';

export interface VoucherOpenPreset {
  partyLedgerId?: string;
  sourceVoucherId?: string;
  referenceNo?: string;
  entries?: VoucherEntry[];
  billReferences?: VoucherBillRef[];
  stockEntries?: StockEntry[];
  isInterState?: boolean;
}

export interface VoucherDraft {
  activeType: VoucherType;
  voucherDate: string;
  voucherNumber: string;
  referenceNo: string;
  narration: string;
  partyLedgerId: string;
  salesLedgerId: string;
  sourceVoucherId?: string;
  isInterState: boolean;
  isTaxInclusive: boolean;
  isReverseCharge: boolean;
  transporterId: string;
  vehicleNumber: string;
  distanceKm: string;
  ewayBillNo: string;
  currencyCode: string;
  exchangeRatePaise: number;
  foreignTotalCents: number;
  invoiceMode: 'item' | 'accounting';
  isOptional: boolean;
  isPostDated: boolean;
  instrumentType: 'Cash' | 'Cheque' | 'NEFT' | 'UPI' | 'RTGS';
  chequeDate: string;
  bankName: string;
  acPayee: boolean;
  entries: VoucherEntry[];
  stockEntries: StockEntry[];
  billReferences: VoucherBillRef[];
  charges: VoucherCharge[];
  costCentres: VoucherCostCentreAlloc[];
  tdsDeduction?: Voucher['tdsDeduction'];
  roundOffMethod: 'nearest' | 'up' | 'down' | 'none';
  roundOffLedgerId: string;
  roundOffPaise: number;
  givingLedgerId: string;
  receivingLedgerId: string;
  visualAmountRupees: string;
  cashBuyerName?: string;
  cashBuyerPhone?: string;
  cashBuyerGstin?: string;
  isDirty: boolean;
  isDisplayMode: boolean;
  editingVoucherId?: string;
}

export function createDefaultDraft(
  type: VoucherType = 'Sales',
  defaultDate: string = getTodayIsoString(),
  _sequence: number = 1
): VoucherDraft {
  return {
    activeType: type,
    voucherDate: defaultDate,
    // Filled in from the engine's series preview (series:getNext). The engine
    // assigns the final number when the voucher is posted.
    voucherNumber: '',
    referenceNo: '',
    narration: '',
    partyLedgerId: '',
    salesLedgerId: '',
    isInterState: false,
    isTaxInclusive: false,
    isReverseCharge: false,
    transporterId: '',
    vehicleNumber: '',
    distanceKm: '',
    ewayBillNo: '',
    currencyCode: 'INR',
    exchangeRatePaise: 100,
    foreignTotalCents: 0,
    invoiceMode: 'item',
    isOptional: false,
    isPostDated: false,
    instrumentType: 'Cash',
    chequeDate: '',
    bankName: '',
    acPayee: true,
    entries: [
      { id: generateId('ve'), ledgerId: '', ledgerName: '', type: 'Dr', amountPaise: 0 },
      { id: generateId('ve'), ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 0 }
    ],
    stockEntries: [],
    billReferences: [],
    charges: [],
    costCentres: [],
    roundOffMethod: ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(type) ? 'nearest' : 'none',
    roundOffLedgerId: '',
    roundOffPaise: 0,
    givingLedgerId: '',
    receivingLedgerId: '',
    visualAmountRupees: '',
    cashBuyerName: '',
    cashBuyerPhone: '',
    cashBuyerGstin: '',
    isDirty: false,
    isDisplayMode: false
  };
}

export function useVoucherDraft() {
  const [draft, setDraft] = useState<VoucherDraft>(() => createDefaultDraft());
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const [showSavedPrompt, setShowSavedPrompt] = useState<boolean>(false);
  const [lastSavedVoucher, setLastSavedVoucher] = useState<Voucher | null>(null);

  const initDraft = (
    type: VoucherType,
    editingVoucher?: Voucher | null,
    defaultDate?: string,
    preset?: VoucherOpenPreset
  ) => {
    setShowDiscardConfirm(false);
    setShowSavedPrompt(false);
    setLastSavedVoucher(null);

    if (editingVoucher) {
      const isDuplicate = Boolean((editingVoucher as any)._isDuplicate);
      const isAlterRequested = Boolean((editingVoucher as any)._alterMode);
      const crEntry = editingVoucher.entries?.find((e) => e.type === 'Cr');
      const drEntry = editingVoucher.entries?.find((e) => e.type === 'Dr');
      const clonedEntries =
        editingVoucher.entries && editingVoucher.entries.length > 0
          ? sortEntriesDebitFirst(
              editingVoucher.entries.map((e) => (isDuplicate ? { ...e, id: generateId('ve') } : e))
            )
          : createDefaultDraft(type, defaultDate).entries;
      const clonedStock = (editingVoucher.stockEntries || []).map((se) =>
        isDuplicate ? { ...se, id: generateId('se') } : se
      );

      const clonedCharges = (editingVoucher.charges || []).map((c) =>
        isDuplicate ? { ...c, id: generateId('chg') } : c
      );
      const clonedBills = isDuplicate ? [] : (editingVoucher.billReferences || []);
      const clonedCostCentres = editingVoucher.costCentres || [];
      const revSide: 'Dr' | 'Cr' =
        editingVoucher.voucherType === 'Sales' || editingVoucher.voucherType === 'Debit Note' ? 'Cr' : 'Dr';
      const nonTaxEntries = clonedEntries.filter(
        (e) =>
          e.ledgerId &&
          e.ledgerId !== editingVoucher.partyLedgerId &&
          !/cgst|sgst|utgst|igst|round[\s_-]*off|central[\s_-]*tax|state[\s_-]*tax|integrated[\s_-]*tax/i.test(
            e.ledgerName || ''
          )
      );
      const detectedRevenue =
        nonTaxEntries.find((e) => e.type === revSide) || nonTaxEntries[0];

      setDraft({
        activeType: editingVoucher.voucherType,
        voucherDate: isDuplicate ? defaultDate || editingVoucher.date : editingVoucher.date,
        voucherNumber: isDuplicate ? '' : editingVoucher.voucherNumber,
        referenceNo: editingVoucher.referenceNo || '',
        narration: editingVoucher.narration || '',
        partyLedgerId: editingVoucher.partyLedgerId || '',
        salesLedgerId: detectedRevenue?.ledgerId || '',
        sourceVoucherId: editingVoucher.sourceVoucherId,
        isInterState: editingVoucher.isInterState || false,
        isTaxInclusive: Boolean(editingVoucher.isTaxInclusive),
        isReverseCharge: Boolean(editingVoucher.isReverseCharge),
        transporterId: editingVoucher.transporterId || '',
        vehicleNumber: editingVoucher.vehicleNumber || '',
        distanceKm: editingVoucher.distanceKm ? String(editingVoucher.distanceKm) : '',
        ewayBillNo: editingVoucher.ewayBillNo || '',
        currencyCode: editingVoucher.currencyCode || 'INR',
        exchangeRatePaise: editingVoucher.exchangeRatePaise || 100,
        foreignTotalCents: editingVoucher.foreignTotalCents || 0,
        invoiceMode: 'item',
        isOptional: Boolean(editingVoucher.isOptional),
        isPostDated: Boolean(editingVoucher.isPostDated),
        instrumentType: (editingVoucher.instrumentType as any) || 'Cash',
        chequeDate: editingVoucher.chequeDate || '',
        bankName: editingVoucher.bankName || '',
        acPayee: editingVoucher.acPayee !== false,
        entries: clonedEntries,
        stockEntries: clonedStock,
        billReferences: clonedBills,
        charges: clonedCharges,
        costCentres: clonedCostCentres,
        tdsDeduction: isDuplicate ? undefined : editingVoucher.tdsDeduction,
        roundOffMethod: editingVoucher.roundOffPaise ? 'nearest' : 'none',
        roundOffLedgerId: editingVoucher.roundOffLedgerId || '',
        roundOffPaise: editingVoucher.roundOffPaise || 0,
        givingLedgerId: crEntry?.ledgerId || '',
        receivingLedgerId: drEntry?.ledgerId || '',
        visualAmountRupees: editingVoucher.totalAmountPaise ? String(editingVoucher.totalAmountPaise / 100) : '',
        isDirty: isDuplicate,
        isDisplayMode: !isDuplicate && !isAlterRequested,
        editingVoucherId: isDuplicate ? undefined : editingVoucher.id
      });
    } else {
      const base = createDefaultDraft(type, defaultDate);
      if (preset?.partyLedgerId) base.partyLedgerId = preset.partyLedgerId;
      if (preset?.sourceVoucherId) base.sourceVoucherId = preset.sourceVoucherId;
      if (preset?.referenceNo) base.referenceNo = preset.referenceNo;
      if (preset?.isInterState !== undefined) base.isInterState = preset.isInterState;
      if (preset?.entries?.length) base.entries = sortEntriesDebitFirst(preset.entries.map((en) => ({ ...en, id: en.id || generateId('en') })));
      if (preset?.billReferences?.length) base.billReferences = preset.billReferences.map((br) => ({ ...br }));
      if (preset?.stockEntries?.length) {
        base.stockEntries = preset.stockEntries.map((se) => ({ ...se, id: generateId('se') }));
      }
      setDraft(base);
    }
  };

  const updateDraft = (updates: Partial<VoucherDraft>) => {
    setDraft((prev) => {
      if (prev.isDisplayMode && updates.isDisplayMode !== false) {
        return prev;
      }
      const changed = Object.entries(updates).some(([k, v]) => (prev as any)[k] !== v);
      if (!changed) return prev;
      return {
        ...prev,
        ...updates,
        isDirty: true
      };
    });
  };

  const setDisplayMode = (isDisplayMode: boolean) => {
    setDraft((prev) => ({ ...prev, isDisplayMode }));
  };

  const resetDraft = (type?: VoucherType, defaultDate?: string) => {
    setDraft(createDefaultDraft(type || draft.activeType, defaultDate || draft.voucherDate));
    setShowDiscardConfirm(false);
    setShowSavedPrompt(false);
    setLastSavedVoucher(null);
  };

  return {
    draft,
    setDraft,
    initDraft,
    updateDraft,
    setDisplayMode,
    resetDraft,
    showDiscardConfirm,
    setShowDiscardConfirm,
    showSavedPrompt,
    setShowSavedPrompt,
    lastSavedVoucher,
    setLastSavedVoucher
  };
}

export type VoucherDraftReturn = ReturnType<typeof useVoucherDraft>;
