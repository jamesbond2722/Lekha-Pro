// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, act } from '@testing-library/react';
import { VoucherHeader } from '../src/components/vouchers/VoucherHeader';
import { VoucherPartyCard } from '../src/components/vouchers/VoucherPartyCard';
import { VoucherLedgerGrid } from '../src/components/vouchers/VoucherLedgerGrid';
import { VoucherFooter } from '../src/components/vouchers/VoucherFooter';
import { useVoucherForm } from '../src/components/vouchers/useVoucherForm';

const groups = [
  { id: 'grp_sundry_debtors', name: 'Sundry Debtors' },
  { id: 'grp_sundry_creditors', name: 'Sundry Creditors' },
  { id: 'grp_sales_accounts', name: 'Sales Accounts' },
  { id: 'grp_purchase_accounts', name: 'Purchase Accounts' },
  { id: 'grp_bank_accounts', name: 'Bank Accounts' },
  { id: 'grp_cash_in_hand', name: 'Cash-in-Hand' }
];

const ledgers = [
  { id: 'l_cash', name: 'Cash', groupId: 'grp_cash_in_hand', groupName: 'Cash-in-Hand', isBankOrCash: true },
  { id: 'l_debtor', name: 'Sharma Traders', groupId: 'grp_sundry_debtors', groupName: 'Sundry Debtors' },
  { id: 'l_creditor', name: 'Verma Supplies', groupId: 'grp_sundry_creditors', groupName: 'Sundry Creditors' },
  { id: 'l_sales', name: 'Sales @18%', groupId: 'grp_sales_accounts', groupName: 'Sales Accounts' },
  { id: 'l_purchase', name: 'Purchase @18%', groupId: 'grp_purchase_accounts', groupName: 'Purchase Accounts' }
];

const stockItems = [
  { id: 'item_1', name: 'Widget A', hsnCode: '8481', unitSymbol: 'PCS', gstRatePercent: 18, currentQty: 10, currentQtyMilli: 10000 }
];

let mockDraftState: any = {
  activeType: 'Sales',
  voucherDate: '2026-03-31',
  voucherNumber: '',
  referenceNo: '',
  narration: '',
  partyLedgerId: '',
  salesLedgerId: '',
  taxLedgerId: '',
  entries: [
    { id: 'r1', ledgerId: '', ledgerName: '', type: 'Dr', amountPaise: 0 },
    { id: 'r2', ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 0 }
  ],
  stockEntries: [],
  additionalCharges: [],
  roundOffPaise: 0,
  isDirty: false
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => {
    const [, setTick] = React.useState(0);
    return {
      activeCompany: { id: 'c1', name: 'Test Co', state: 'Karnataka', stateCode: '29', financialYearStart: '2025-04-01' },
      currentDate: '2026-03-31',
      ledgers,
      groups,
      godowns: [{ id: 'g1', name: 'Main' }],
      stockItems,
      vouchers: [],
      pluginSettings: {},
      saveVoucher: vi.fn(async () => ({ success: true })),
      deleteVoucher: vi.fn(async () => ({ success: true })),
      openMasterModal: vi.fn(),
      openVoucherModal: vi.fn(),
      refreshData: vi.fn(async () => {}),
      isVisualMode: false,
      setIsVisualMode: vi.fn(),
      forceCloseVoucherTab: vi.fn(),
      closeVoucherModal: vi.fn(),
      voucherDraft: {
        draft: mockDraftState,
        updateDraft: (patch: any) => {
          mockDraftState = { ...mockDraftState, ...patch, isDirty: true };
          setTick((t) => t + 1);
        },
        setDraft: (fn: any) => {
          mockDraftState = typeof fn === 'function' ? fn(mockDraftState) : fn;
          setTick((t) => t + 1);
        },
        setLastSavedVoucher: vi.fn(),
        setShowSavedPrompt: vi.fn()
      }
    };
  }
}));

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => k,
    tr: (s: string) => s,
    tm: (s: string) => s
  })
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Round 2: voucher tab order & safe type switching', () => {
  it.each(['Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Contra', 'Payment', 'Receipt', 'Journal'])(
    'excludes toolbar/utility buttons from Tab order on %s',
    (voucherType) => {
      const isInvoice = ['Sales', 'Purchase', 'Credit Note', 'Debit Note'].includes(voucherType);
      const mockForm: any = {
        activeCompany: { id: 'c1', name: 'Test Co' },
        activeType: voucherType,
        changeVoucherType: vi.fn(),
        isVisualMode: false,
        setIsVisualMode: vi.fn(),
        invoiceMode: 'item',
        setInvoiceMode: vi.fn(),
        isOptional: false,
        setIsOptional: vi.fn(),
        isPostDated: false,
        setIsPostDated: vi.fn(),
        instrumentType: 'Cash',
        setInstrumentType: vi.fn(),
        onClose: vi.fn(),
        voucherNumber: 'V-1',
        setVoucherNumber: vi.fn(),
        voucherDate: '2026-03-31',
        setVoucherDate: vi.fn(),
        referenceNo: '',
        setReferenceNo: vi.fn(),
        narration: '',
        setNarration: vi.fn(),
        isInterState: false,
        isTaxInclusive: false,
        setIsTaxInclusive: vi.fn(),
        isReverseCharge: false,
        setIsReverseCharge: vi.fn(),
        isDisplayMode: false,
        ledgers,
        groups,
        vouchers: [],
        partyLedgerId: '',
        setPartyLedgerId: vi.fn(),
        salesLedgerId: '',
        setSalesLedgerId: vi.fn(),
        entries: [
          { id: 'r1', ledgerId: '', ledgerName: '', type: 'Dr', amountPaise: 0 },
          { id: 'r2', ledgerId: '', ledgerName: '', type: 'Cr', amountPaise: 0 }
        ],
        setEntries: vi.fn(),
        billReferences: [],
        costCentres: [],
        handleSave: vi.fn(),
        validation: { isBalanced: true, totalDrPaise: 0, totalCrPaise: 0, diffPaise: 0 },
        canSave: false
      };

      const { container } = render(
        <div>
          <VoucherHeader form={mockForm} />
          <div id="voucher-body-area">
            {isInvoice ? <VoucherPartyCard form={mockForm} /> : <VoucherLedgerGrid form={mockForm} />}
          </div>
          <VoucherFooter form={mockForm} onOpenRecurring={vi.fn()} />
        </div>
      );

      const tabbables = Array.from(
        container.querySelectorAll<HTMLElement>('button,select,input,textarea,[tabindex]')
      ).filter((el) => el.tabIndex >= 0 && !(el as HTMLInputElement).disabled);

      const nonAllowedButtons = tabbables.filter(
        (el) =>
          el.tagName === 'BUTTON' &&
          !el.closest('[data-keyboard-list]') &&
          !['voucher-cancel-btn', 'voucher-save-btn'].includes(el.id) &&
          !el.hasAttribute('data-grid-id')
      );
      expect(nonAllowedButtons).toEqual([]);
    }
  );

  it('clears orphan stock lines and balances draft when switching from filled Sales to Payment', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { result } = renderHook(() => useVoucherForm('Sales'));

    act(() => {
      result.current.setStockEntries([
        { id: 's1', itemId: 'item_1', itemName: 'Widget A', qty: 1, qtyMilli: 1000, ratePaise: 50000, gstRatePercent: 18, amountPaise: 59000 } as any
      ]);
      result.current.setPartyLedgerId('l_debtor');
    });

    act(() => {
      result.current.changeVoucherType('Payment');
    });

    expect(result.current.activeType).toBe('Payment');
    expect(result.current.stockEntries).toEqual([]);
    expect(result.current.entries.every((e) => e.amountPaise === 0)).toBe(true);
  });
});
