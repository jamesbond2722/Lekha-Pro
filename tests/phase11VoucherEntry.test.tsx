// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SearchableSelect } from '../src/components/common/SearchableSelect';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { VoucherVisualGrid } from '../src/components/vouchers/VoucherVisualGrid';
import { DayBookView } from '../src/components/reports/DayBookView';
import { useVoucherDraft } from '../src/context/useVoucherDraft';

const mockOpenMaster = vi.fn((_type, cb) => cb?.('led_new_99', 'Zeta Traders'));
const mockOpenVoucherModal = vi.fn();

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => {
      const draftHook = useVoucherDraft();
      return {
        activeCompany: { id: 'c1', name: 'Test Traders', stateCode: '29', financialYearStart: '2024-04-01' },
        ledgers: [
          { id: 'led_cash', name: 'Cash', groupId: 'g1', groupName: 'Cash-in-Hand', isBankOrCash: true, openingBalancePaise: 0, openingBalanceType: 'Dr' },
          { id: 'led_rent', name: 'Office Rent', groupId: 'g2', groupName: 'Indirect Expenses', isBankOrCash: false, openingBalancePaise: 0, openingBalanceType: 'Dr' }
        ],
        groups: [
          { id: 'g1', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false },
          { id: 'g2', name: 'Indirect Expenses', nature: 'Expense', affectsGrossProfit: false }
        ],
        stockItems: [],
        vouchers: [
          {
            id: 'v_prev', companyId: 'c1', voucherNumber: 'SL-1', voucherType: 'Sales',
            date: '2024-06-01', narration: 'Previous monthly AMC invoice', totalAmountPaise: 10000,
            isInterState: false, subtotalPaise: 10000, cgstTotalPaise: 0, sgstTotalPaise: 0, igstTotalPaise: 0,
            roundOffPaise: 0, createdAt: '', updatedAt: '', entries: []
          }
        ],
        isVisualMode: true,
        setIsVisualMode: vi.fn(),
        pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: true },
        openMasterModal: mockOpenMaster,
        openVoucherModal: mockOpenVoucherModal,
        voucherDraft: draftHook,
        forceCloseVoucherTab: vi.fn(),
        closeVoucherModal: vi.fn(),
        setActiveView: vi.fn(),
        deleteVoucher: vi.fn(),
        setPrintVoucher: vi.fn(),
        setPrintMode: vi.fn(),
        periodFrom: '2024-04-01',
        periodTo: '2025-03-31',
        activeTab: { id: 'daybook', metadata: {} },
        currentDate: '2024-06-15',
        saveVoucher: vi.fn().mockResolvedValue(undefined)
      };
    }
  };
});

describe('Phase 11: Voucher Alt+C, Invoice Mode Switch, Repeat Narration & Duplication', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows persistent + Create (Alt+C) row inside SearchableSelect dropdown and fires onAltC', () => {
    const onAltC = vi.fn();
    render(
      <SearchableSelect
        value=""
        options={[{ id: '1', label: 'Cash' }]}
        onChange={vi.fn()}
        onAltC={onAltC}
        placeholder="Pick ledger"
      />
    );
    const input = screen.getByPlaceholderText('Pick ledger');
    fireEvent.focus(input);
    const createBtn = screen.getByRole('button', { name: /Create New \(Alt\+C\)/i });
    expect(createBtn).toBeTruthy();
    fireEvent.mouseDown(createBtn);
    expect(onAltC).toHaveBeenCalledTimes(1);
  });

  it('Guided Mode renders + Alt+C New Ledger buttons on both sides (Debit first, Credit second)', () => {
    const setGivingLedgerId = vi.fn();
    const setReceivingLedgerId = vi.fn();
    const syncVisualToEntries = vi.fn();
    const fakeForm: any = {
      ledgers: [{ id: 'led_cash', name: 'Cash', groupId: 'g1', isBankOrCash: true }],
      activeType: 'Payment',
      openMasterModal: mockOpenMaster,
      givingLedgerId: '',
      setGivingLedgerId,
      receivingLedgerId: 'led_rent',
      setReceivingLedgerId,
      visualAmountRupees: '500',
      setVisualAmountRupees: vi.fn(),
      syncVisualToEntries
    };

    render(<VoucherVisualGrid form={fakeForm} />);
    const buttons = screen.getAllByRole('button', { name: /\+ Alt\+C New Ledger/i });
    expect(buttons).toHaveLength(2);
    // Card 0 is Debit (Dr) on top -> updates receivingLedgerId
    fireEvent.click(buttons[0]);
    expect(setReceivingLedgerId).toHaveBeenCalledWith('led_new_99');
    expect(syncVisualToEntries).toHaveBeenCalledWith('500', '', 'led_new_99', undefined, 'Zeta Traders');

    // Card 1 is Credit (Cr) below -> updates givingLedgerId
    fireEvent.click(buttons[1]);
    expect(setGivingLedgerId).toHaveBeenCalledWith('led_new_99');
    expect(syncVisualToEntries).toHaveBeenCalledWith('500', 'led_new_99', 'led_rent', 'Zeta Traders');
  });

  it('uses Universal Smart View on Sales without legacy mode switcher or voucher-type clutter, and keeps Optional & Repeat Prev Narration', () => {
    render(<VoucherView />);
    expect(screen.queryByRole('button', { name: 'Accounting Invoice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Item Invoice' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dr/Cr' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Contra' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Payment' })).toBeNull();
    expect(screen.getByText(/Service \/ Direct Ledger Lines, Charges & Round-Off/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Voucher Options' }));
    fireEvent.click(screen.getByRole('button', { name: /Regular Posting/i }));
    expect(screen.getByRole('button', { name: /Optional \(Non-Accounting\)/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Repeat Prev \(Ctrl\+R\)/i }));
    const narrInput = screen.getByPlaceholderText(/Being payment made/i) as HTMLInputElement;
    expect(narrInput.value).toBe('Previous monthly AMC invoice');
  });

  it('useVoucherDraft initializes real edit values and creates clean unsaved duplicates', () => {
    let latestHook: any;
    const Probe = () => {
      latestHook = useVoucherDraft();
      return null;
    };
    render(<Probe />);
    const orig: any = {
      id: 'vch_orig', voucherNumber: 'PMT-10', voucherType: 'Payment', date: '2024-05-01',
      totalAmountPaise: 75000, narration: 'Rent',
      entries: [
        { id: 'e1', ledgerId: 'led_rent', ledgerName: 'Office Rent', type: 'Dr', amountPaise: 75000 },
        { id: 'e2', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 75000 }
      ]
    };

    act(() => {
      latestHook.initDraft('Payment', orig, '2024-06-15');
    });
    expect(latestHook.draft.editingVoucherId).toBe('vch_orig');
    expect(latestHook.draft.voucherNumber).toBe('PMT-10');
    expect(latestHook.draft.givingLedgerId).toBe('led_cash');
    expect(latestHook.draft.receivingLedgerId).toBe('led_rent');
    expect(latestHook.draft.visualAmountRupees).toBe('750');

    act(() => {
      latestHook.initDraft('Payment', { ...orig, _isDuplicate: true }, '2024-06-15');
    });
    expect(latestHook.draft.editingVoucherId).toBeUndefined();
    expect(latestHook.draft.voucherNumber).toBe('');
    expect(latestHook.draft.givingLedgerId).toBe('led_cash');
    expect(latestHook.draft.receivingLedgerId).toBe('led_rent');
    expect(latestHook.draft.visualAmountRupees).toBe('750');
    expect(latestHook.draft.entries[0].id).not.toBe('e1');
  });

  it('DayBook Duplicate button opens an unsaved _isDuplicate voucher copy', () => {
    render(<DayBookView />);
    const dupBtn = screen.getByTitle(/Duplicate Voucher/i);
    fireEvent.click(dupBtn);
    expect(mockOpenVoucherModal).toHaveBeenCalledTimes(1);
    const [vType, vCopy] = mockOpenVoucherModal.mock.calls[0];
    expect(vType).toBe('Sales');
    expect(vCopy._isDuplicate).toBe(true);
    expect(vCopy.id).toBe('v_prev');
  });
});
