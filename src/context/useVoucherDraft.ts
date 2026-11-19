import { useState } from 'react';
import { Voucher, VoucherType, VoucherEntry, StockEntry } from '../types';
import { generateId } from '../utils/formatters';

export interface VoucherDraft {
  activeType: VoucherType;
  voucherDate: string;
  voucherNumber: string;
  referenceNo: string;
  narration: string;
  partyLedgerId: string;
  isInterState: boolean;
  entries: VoucherEntry[];
  stockEntries: StockEntry[];
  givingLedgerId: string;
  receivingLedgerId: string;
  visualAmountRupees: string;
  isDirty: boolean;
  editingVoucherId?: string;
}

export function createDefaultDraft(
  type: VoucherType = 'Sales', 
  defaultDate: string = new Date().toISOString().split('T')[0]
): VoucherDraft {
  return {
    activeType: type,
    voucherDate: defaultDate,
    voucherNumber: `${type.substring(0, 3).toUpperCase()}/24-25/${Math.floor(100 + Math.random() * 900)}`,
    referenceNo: '',
    narration: '',
    partyLedgerId: type === 'Sales' ? 'led_debtor_sunrise' : type === 'Purchase' ? 'led_creditor_bharat' : '',
    isInterState: false,
    entries: [
      { id: generateId('ve'), ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 0 },
      { id: generateId('ve'), ledgerId: 'led_sales_local', ledgerName: 'Sales Accounts - Local @ 18%', type: 'Cr', amountPaise: 0 }
    ],
    stockEntries: [],
    givingLedgerId: 'led_hdfc_bank',
    receivingLedgerId: 'led_office_rent',
    visualAmountRupees: '',
    isDirty: false
  };
}

export function useVoucherDraft() {
  const [draft, setDraft] = useState<VoucherDraft>(() => createDefaultDraft());
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const [showSavedPrompt, setShowSavedPrompt] = useState<boolean>(false);

  const initDraft = (
    type: VoucherType, 
    editingVoucher?: Voucher | null, 
    defaultDate?: string
  ) => {
    setShowDiscardConfirm(false);
    setShowSavedPrompt(false);

    if (editingVoucher) {
      setDraft({
        activeType: editingVoucher.voucherType,
        voucherDate: editingVoucher.date,
        voucherNumber: editingVoucher.voucherNumber,
        referenceNo: editingVoucher.referenceNo || '',
        narration: editingVoucher.narration || '',
        partyLedgerId: editingVoucher.partyLedgerId || '',
        isInterState: editingVoucher.isInterState || false,
        entries: editingVoucher.entries && editingVoucher.entries.length > 0
          ? editingVoucher.entries
          : createDefaultDraft(type, defaultDate).entries,
        stockEntries: editingVoucher.stockEntries || [],
        givingLedgerId: 'led_hdfc_bank',
        receivingLedgerId: 'led_office_rent',
        visualAmountRupees: '',
        isDirty: false,
        editingVoucherId: editingVoucher.id
      });
    } else {
      setDraft(createDefaultDraft(type, defaultDate));
    }
  };

  const updateDraft = (updates: Partial<VoucherDraft>) => {
    setDraft((prev) => ({
      ...prev,
      ...updates,
      isDirty: true
    }));
  };

  const resetDraft = (type?: VoucherType, defaultDate?: string) => {
    setDraft(createDefaultDraft(type || draft.activeType, defaultDate || draft.voucherDate));
    setShowDiscardConfirm(false);
    setShowSavedPrompt(false);
  };

  return {
    draft,
    setDraft,
    initDraft,
    updateDraft,
    resetDraft,
    showDiscardConfirm,
    setShowDiscardConfirm,
    showSavedPrompt,
    setShowSavedPrompt
  };
}

export type VoucherDraftReturn = ReturnType<typeof useVoucherDraft>;
