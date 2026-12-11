// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherVisualGrid } from '../src/components/vouchers/VoucherVisualGrid';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import type { VoucherEntry } from '../src/types';

const mockSetVisualMode = vi.fn();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Phase 2 Traders', stateCode: '29', financialYearStart: '2026-04-01' },
    ledgers: [
      { id: 'led_rent', name: 'Office Rent', groupId: 'grp_exp', groupName: 'Indirect Expenses', isBankOrCash: false },
      { id: 'led_cash', name: 'Cash', groupId: 'grp_cash', groupName: 'Cash-in-Hand', isBankOrCash: true },
      { id: 'led_hdfc', name: 'HDFC Bank', groupId: 'grp_bank', groupName: 'Bank Accounts', isBankOrCash: true }
    ],
    groups: [
      { id: 'grp_cash', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_bank', name: 'Bank Accounts', nature: 'Asset', affectsGrossProfit: false },
      { id: 'grp_exp', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false }
    ],
    godowns: [],
    stockItems: [],
    vouchers: [],
    saveVoucher: vi.fn(),
    deleteVoucher: vi.fn(),
    openVoucherModal: vi.fn(),
    openMasterModal: vi.fn(),
    isVisualMode: true,
    setIsVisualMode: mockSetVisualMode,
    pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: true },
    voucherDraft: {
      showDiscardConfirm: false,
      setShowDiscardConfirm: vi.fn(),
      showSavedPrompt: false,
      setShowSavedPrompt: vi.fn(),
      updateDraft: vi.fn(),
      resetDraft: vi.fn(),
      draft: {
        activeType: 'Journal',
        voucherNumber: 'JRN/001',
        voucherDate: '2026-06-10',
        referenceNo: '',
        narration: '',
        entries: [],
        stockEntries: [],
        billReferences: [],
        charges: [],
        costCentres: [],
        roundOffMethod: 'none',
        roundOffLedgerId: '',
        roundOffPaise: 0,
        invoiceMode: 'item',
        isOptional: false,
        isPostDated: false,
        instrumentType: 'Cash',
        givingLedgerId: '',
        receivingLedgerId: '',
        visualAmountRupees: '',
        isDirty: false
      }
    },
    forceCloseVoucherTab: vi.fn(),
    closeVoucherModal: vi.fn(),
    setPrintVoucher: vi.fn(),
    setPrintMode: vi.fn(),
    currentDate: '2026-06-10'
  })
}));

const SAMPLE_LEDGERS: any[] = [
  { id: 'led_rent', name: 'Office Rent', groupId: 'grp_exp', groupName: 'Indirect Expenses', isBankOrCash: false },
  { id: 'led_cash', name: 'Cash', groupId: 'grp_cash', groupName: 'Cash-in-Hand', isBankOrCash: true },
  { id: 'led_hdfc', name: 'HDFC Bank', groupId: 'grp_bank', groupName: 'Bank Accounts', isBankOrCash: true }
];

afterEach(() => {
  cleanup();
});

describe('Phase 2 Unified Vouchers: Debit-First Journal, Auto-Split & Keyboard Dr/Cr Flip', () => {
  it('routes Journal vouchers through unified Debit-First Visual view without forced rigid table', () => {
    render(<VoucherVisualGrid form={{ activeType: 'Journal', ledgers: SAMPLE_LEDGERS, entries: [] } as any} />);
    expect(screen.getByText('Journal Entry (Debit → Credit)')).toBeTruthy();
    expect(screen.getByText('Debit Accounts (Dr / By)')).toBeTruthy();
    expect(screen.getByText('Credit Accounts (Cr / To)')).toBeTruthy();
  });

  it('auto-adds a balanced split Credit row when Enter is pressed on an unbalanced Credit amount', () => {
    const SplitHarness: React.FC = () => {
      const [entries, setEntries] = useState<VoucherEntry[]>([
        { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 1000000 },
        { id: 'c1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 400000 }
      ]);
      return (
        <VoucherVisualGrid
          form={{
            activeType: 'Payment',
            ledgers: SAMPLE_LEDGERS,
            openMasterModal: vi.fn(),
            entries,
            setEntries
          } as any}
        />
      );
    };

    const { container } = render(<SplitHarness />);
    const firstCrAmt = document.getElementById('voucher-guided-credit-amt-0') as HTMLInputElement;
    fireEvent.keyDown(firstCrAmt, { key: 'Enter' });

    const crInputs = container.querySelectorAll('[data-guided-side="Cr"] input[inputmode="decimal"]');
    expect(crInputs).toHaveLength(2);
    expect((crInputs[1] as HTMLInputElement).value).toBe('6000');
  });

  it('flips a row between Debit and Credit blocks purely via keyboard without mouse clicks', () => {
    const FlipHarness: React.FC = () => {
      const [entries, setEntries] = useState<VoucherEntry[]>([
        { id: 'd1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 500000 },
        { id: 'd2', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 200000 },
        { id: 'c1', ledgerId: 'led_hdfc', ledgerName: 'HDFC Bank', type: 'Cr', amountPaise: 700000 }
      ]);
      return (
        <VoucherVisualGrid
          form={{
            activeType: 'Journal',
            ledgers: SAMPLE_LEDGERS,
            openMasterModal: vi.fn(),
            entries,
            setEntries
          } as any}
        />
      );
    };

    const { container } = render(<FlipHarness />);
    expect(container.querySelectorAll('[data-guided-side="Dr"] input[inputmode="decimal"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-guided-side="Cr"] input[inputmode="decimal"]')).toHaveLength(1);

    const row2FlipBtn = container.querySelectorAll('[data-guided-side="Dr"] button[aria-label*="switch Debit or Credit"]')[1];
    fireEvent.keyDown(row2FlipBtn, { key: 'c' });

    expect(container.querySelectorAll('[data-guided-side="Dr"] input[inputmode="decimal"]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-guided-side="Cr"] input[inputmode="decimal"]')).toHaveLength(2);
  });

  it('renders Journal inside VoucherView using Debit-First view and offers Table View switch when visual mode is on', () => {
    render(<VoucherView />);
    expect(screen.getByText('Journal Entry (Debit → Credit)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Voucher Options' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Table View' }));
    expect(mockSetVisualMode).toHaveBeenCalledWith(false);
  });
});
