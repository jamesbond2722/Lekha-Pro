// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { handleMasterFormKeyDown } from '../src/utils/formEnterFlow';
import { VoucherView } from '../src/components/vouchers/VoucherView';

const mockLedgerDr = { id: 'l_cash', name: 'Cash', groupId: 'g_cash', groupName: 'Cash-in-Hand', currentBalancePaise: 150000, currentBalanceType: 'Dr', isBankOrCash: true };
const mockLedgerCr = { id: 'l_sales', name: 'Sales A/c', groupId: 'g_sales', groupName: 'Sales Accounts', currentBalancePaise: 0, currentBalanceType: 'Cr' };

const mockFormState = {
  activeCompany: { id: 'c1', name: 'Surya Traders', state: 'Maharashtra', stateCode: '27' },
  activeType: 'Journal' as any,
  changeVoucherType: vi.fn(),
  isVisualMode: false,
  setIsVisualMode: vi.fn(),
  invoiceMode: 'item' as const,
  setInvoiceMode: vi.fn(),
  isOptional: false,
  setIsOptional: vi.fn(),
  isPostDated: false,
  setIsPostDated: vi.fn(),
  instrumentType: 'Cash' as const,
  setInstrumentType: vi.fn(),
  voucherNumber: 'JRNL-01',
  setVoucherNumber: vi.fn(),
  voucherDate: '2026-03-31',
  setVoucherDate: vi.fn(),
  referenceNo: '',
  setReferenceNo: vi.fn(),
  isInterState: false,
  isTaxInclusive: false,
  setIsTaxInclusive: vi.fn(),
  isReverseCharge: false,
  setIsReverseCharge: vi.fn(),
  ledgers: [mockLedgerDr, mockLedgerCr],
  groups: [
    { id: 'g_cash', name: 'Cash-in-Hand', nature: 'Asset' },
    { id: 'g_sales', name: 'Sales Accounts', nature: 'Income' }
  ],
  stockItems: [],
  godowns: [],
  ledgersById: new Map(),
  billReferences: [],
  setBillReferences: vi.fn(),
  costCentres: [],
  setCostCentres: vi.fn(),
  narration: '',
  setNarration: vi.fn(),
  lastSameTypeNarration: '',
  autoNarrationEnabled: false,
  validation: { isBalanced: true, totalDrPaise: 100000, totalCrPaise: 100000, diffPaise: 0 },
  handleSave: vi.fn(),
  onClose: vi.fn(),
  forceCloseVoucherTab: vi.fn(),
  openMasterModal: vi.fn(),
  openVoucherModal: vi.fn(),
  savedPrompt: null,
  setSavedPrompt: vi.fn(),
  useByTo: true,
  voucherDraft: { draft: {}, showDiscardConfirm: false, setShowDiscardConfirm: vi.fn() },
  currencyCode: 'INR',
  setCurrencyCode: vi.fn(),
  exchangeRate: 1,
  setExchangeRate: vi.fn(),
  vouchers: []
};

vi.mock('../src/components/vouchers/useVoucherForm', () => ({
  useVoucherForm: () => {
    const [entries, setEntries] = useState([
      { id: 'r1', type: 'Dr' as const, ledgerId: 'l_cash', ledgerName: 'Cash', amountPaise: 100000 },
      { id: 'r2', type: 'Cr' as const, ledgerId: 'l_sales', ledgerName: 'Sales A/c', amountPaise: 100000 }
    ]);
    return { ...mockFormState, entries, setEntries };
  }
}));
vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    currentDate: '2026-03-31',
    isVisualMode: false,
    voucherDraft: {
      draft: { activeType: 'Journal', voucherNumber: 'JRNL-01' },
      showDiscardConfirm: false,
      setShowDiscardConfirm: vi.fn(),
      showSavedPrompt: false,
      lastSavedVoucher: null,
      resetDraft: vi.fn()
    },
    forceCloseVoucherTab: vi.fn(),
    setPrintVoucher: vi.fn(),
    setPrintMode: vi.fn(),
    refreshData: vi.fn(),
    activeCompany: mockFormState.activeCompany,
    ledgers: mockFormState.ledgers,
    groups: mockFormState.groups,
    vouchers: [],
    costCentresList: [],
    godowns: []
  })
}));
vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({ t: (k: string) => k, tr: (s: string) => s, tm: (s: string) => s })
}));
vi.mock('../src/shortcuts/useShortcut', () => ({ useShortcut: vi.fn() }));
vi.mock('../src/components/vouchers/VoucherTdsPanel', () => ({ VoucherTdsPanel: () => null }));
vi.mock('../src/components/vouchers/MultiCurrencyBar', () => ({ MultiCurrencyBar: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 10: Universal Backspace & Pinned Save Bar', () => {
  it('handleMasterFormKeyDown steps back on Backspace at cursor 0 / empty without breaking typing deletion', () => {
    render(
      <form onKeyDown={handleMasterFormKeyDown}>
        <input aria-label="First" defaultValue="Sales" />
        <input aria-label="Second" defaultValue="AB" />
        <button type="submit">Save</button>
      </form>
    );

    const first = screen.getByLabelText('First') as HTMLInputElement;
    const second = screen.getByLabelText('Second') as HTMLInputElement;
    second.focus();
    // With cursor at end of 'AB', Backspace should NOT step back yet
    second.setSelectionRange(2, 2);
    fireEvent.keyDown(second, { key: 'Backspace' });
    expect(document.activeElement).toBe(second);

    // At cursor 0 (or empty), Backspace steps back to First
    second.setSelectionRange(0, 0);
    fireEvent.keyDown(second, { key: 'Backspace' });
    expect(document.activeElement).toBe(first);
  });

  it('pins Balanced + Save bar outside #voucher-body-area and chains Backspace from Narration -> Grid -> Header', () => {
    render(<VoucherView />);

    const bodyArea = document.getElementById('voucher-body-area')!;
    const saveBtn = document.getElementById('voucher-save-btn') as HTMLButtonElement;
    const narrationInput = document.getElementById('voucher-narration-input') as HTMLInputElement;
    expect(bodyArea.contains(narrationInput)).toBe(true);
    expect(bodyArea.contains(saveBtn)).toBe(false);

    // Enter on Narration -> Save button -> Backspace -> Narration
    narrationInput.focus();
    narrationInput.setSelectionRange(0, 0);
    fireEvent.keyDown(narrationInput, { key: 'Enter' });
    expect(document.activeElement).toBe(saveBtn);

    fireEvent.keyDown(saveBtn, { key: 'Backspace' });
    expect(document.activeElement).toBe(narrationInput);

    // Backspace on empty Narration steps back to last grid amount cell (row 1, col 2)
    fireEvent.keyDown(narrationInput, { key: 'Backspace' });
    const row1Amt = document.querySelector('[data-grid-id="voucher_ledger_grid"][data-grid-row="1"][data-grid-col="2"]') as HTMLInputElement;
    expect(document.activeElement).toBe(row1Amt);

    // Backspace from cell (0, 0) steps out to #voucher-ref-input, then #voucher-date-input, then #voucher-number-input
    const row0Side = document.querySelector('[data-grid-id="voucher_ledger_grid"][data-grid-row="0"][data-grid-col="0"]') as HTMLElement;
    row0Side.focus();
    fireEvent.keyDown(row0Side, { key: 'Backspace' });
    const refInput = document.getElementById('voucher-ref-input') as HTMLInputElement;
    expect(document.activeElement).toBe(refInput);

    fireEvent.keyDown(refInput, { key: 'Backspace' });
    const dateInput = document.getElementById('voucher-date-input') as HTMLInputElement;
    expect(document.activeElement).toBe(dateInput);

    dateInput.setSelectionRange(0, 0);
    fireEvent.keyDown(dateInput, { key: 'Backspace' });
    expect(document.activeElement).toBe(document.getElementById('voucher-number-input'));
  });
});
