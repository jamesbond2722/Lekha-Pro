// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { getIsoWeekday } from '../src/components/vouchers/VoucherHeaderMetaRow';
import { useVoucherDraft } from '../src/context/useVoucherDraft';
import type { AccountGroup, Ledger, StockEntry, StockItem, Voucher } from '../src/types';

const TEST_LEDGERS: Ledger[] = [
  {
    id: 'led_cash', companyId: 'c1', name: 'Cash', groupId: 'grp_cash',
    groupName: 'Cash-in-Hand', openingBalancePaise: 2362598, openingBalanceType: 'Dr',
    isBankOrCash: true, isTaxLedger: false, isActive: true, createdAt: ''
  },
  {
    id: 'led_sales_18', companyId: 'c1', name: 'GST STATE SAIES @18%', groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts', openingBalancePaise: 824344623, openingBalanceType: 'Cr',
    isBankOrCash: false, isTaxLedger: false, isActive: true, createdAt: ''
  },
  {
    id: 'led_cgst_9', companyId: 'c1', name: 'CGST @9%', groupId: 'grp_duties',
    groupName: 'Duties & Taxes', openingBalancePaise: 0, openingBalanceType: 'Cr',
    isBankOrCash: false, isTaxLedger: true, isActive: true, createdAt: ''
  },
  {
    id: 'led_sgst_9', companyId: 'c1', name: 'SGST@9%', groupId: 'grp_duties',
    groupName: 'Duties & Taxes', openingBalancePaise: 0, openingBalanceType: 'Cr',
    isBankOrCash: false, isTaxLedger: true, isActive: true, createdAt: ''
  },
  {
    id: 'led_round_off', companyId: 'c1', name: 'ROUND OFF', groupId: 'grp_duties',
    groupName: 'Indirect Expenses', openingBalancePaise: 0, openingBalanceType: 'Dr',
    isBankOrCash: false, isTaxLedger: false, isActive: true, createdAt: ''
  }
];

const TEST_GROUPS: AccountGroup[] = [
  { id: 'grp_cash', companyId: 'c1', name: 'Cash-in-Hand', nature: 'Asset', affectsGrossProfit: false, isSystem: true },
  { id: 'grp_sales_accounts', companyId: 'c1', name: 'Sales Accounts', nature: 'Income', affectsGrossProfit: true, isSystem: true },
  { id: 'grp_duties', companyId: 'c1', name: 'Duties & Taxes', nature: 'Liability', affectsGrossProfit: false, isSystem: true }
];

const THIRTEEN_LINES: Array<[string, number, number]> = [
  ['15wt MB Panel', 3, 29500],
  ['Current Tape', 2, 1800],
  ['12M Metal Box', 5, 11000],
  ['1" Cpvc Clamps', 5, 500],
  ['1" Cpvc Coller (A)', 5, 2300],
  ['2 1/2"PVC Air Cap', 5, 1500],
  ['3"m-Screw', 10, 1000],
  ['19mm Nail Clip', 10, 3000],
  ['1" CPVC SDR Pipes IM', 4, 40000],
  ['2 1/2" M-Screw', 8, 500],
  ['90mm Pvc Mahesh Pipe', 2, 65000],
  ['3/4" G.I.Tee', 5, 7000],
  ['F.F 6 A Socket', 2, 4000]
];

const STOCK_ITEMS_13: StockItem[] = THIRTEEN_LINES.map(([name, , ratePaise], idx) => ({
  id: `itm_${idx + 1}`,
  companyId: 'c1',
  name,
  hsnCode: '940540',
  unitSymbol: 'PCS',
  gstRatePercent: 18,
  standardSellingPricePaise: ratePaise,
  standardPurchasePricePaise: Math.round(ratePaise * 0.8),
  openingQtyMilli: 0,
  openingRatePaise: 0,
  openingValuePaise: 0
}));

const STOCK_ENTRIES_13: StockEntry[] = THIRTEEN_LINES.map(([name, qty, ratePaise], idx) => {
  const amt = qty * ratePaise;
  return {
    id: `se_${idx + 1}`,
    itemId: `itm_${idx + 1}`,
    itemName: name,
    hsnCode: '940540',
    qty,
    qtyMilli: qty * 1000,
    unitSymbol: 'PCS',
    ratePaise,
    amountPaise: amt,
    gstRatePercent: 0,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: 0,
    totalPaise: amt
  };
});

// 13 lines sum: 885 + 36 + 550 + 25 + 115 + 75 + 100 + 300 + 1600 + 40 + 1300 + 350 + 80 = 5456.00 (66 PCS)
const SALES_1595_FULL: Voucher = {
  id: 'vch_1595_full',
  companyId: 'c1',
  voucherNumber: '1595',
  voucherType: 'Sales',
  date: '2026-03-31',
  partyLedgerId: 'led_cash',
  partyName: 'Cash',
  isInterState: false,
  narration: '',
  subtotalPaise: 545600,
  cgstTotalPaise: 49104,
  sgstTotalPaise: 49104,
  igstTotalPaise: 0,
  roundOffPaise: -8,
  totalAmountPaise: 643800,
  createdAt: '2026-03-31',
  updatedAt: '2026-03-31',
  entries: [
    { id: 've1', ledgerId: 'led_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 643800 },
    { id: 've2', ledgerId: 'led_sales_18', ledgerName: 'GST STATE SAIES @18%', type: 'Cr', amountPaise: 545600 },
    { id: 've3', ledgerId: 'led_cgst_9', ledgerName: 'CGST @9%', type: 'Cr', amountPaise: 49104 },
    { id: 've4', ledgerId: 'led_sgst_9', ledgerName: 'SGST@9%', type: 'Cr', amountPaise: 49104 },
    { id: 've5', ledgerId: 'led_round_off', ledgerName: 'ROUND OFF', type: 'Dr', amountPaise: 8 }
  ],
  stockEntries: STOCK_ENTRIES_13
};

let sharedDraftHook: ReturnType<typeof useVoucherDraft>;

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'M.S.AGENCIES - (from 1-Apr-25)', stateCode: '29', financialYearStart: '2025-04-01' },
      ledgers: TEST_LEDGERS,
      groups: TEST_GROUPS,
      stockGroups: [],
      categories: [],
      godowns: [{ id: 'gd1', name: 'Main' }],
      units: [{ id: 'u1', symbol: 'PCS' }, { id: 'u2', symbol: 'KG' }],
      stockItems: STOCK_ITEMS_13,
      vouchers: [SALES_1595_FULL],
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: false },
      openMasterModal: vi.fn(),
      openVoucherModal: vi.fn(),
      voucherDraft: sharedDraftHook,
      forceCloseVoucherTab: vi.fn(),
      closeVoucherModal: vi.fn(),
      setActiveView: vi.fn(),
      deleteVoucher: vi.fn(),
      setPrintVoucher: vi.fn(),
      setPrintMode: vi.fn(),
      periodFrom: '2025-04-01',
      periodTo: '2026-03-31',
      activeTab: { id: 'tab_vouchers', metadata: {} },
      currentDate: '2026-03-31',
      saveVoucher: vi.fn().mockResolvedValue(undefined)
    })
  };
});

const Harness: React.FC<{ initialVoucher?: Voucher | null; alterMode?: boolean }> = ({ initialVoucher, alterMode }) => {
  sharedDraftHook = useVoucherDraft();
  React.useEffect(() => {
    if (initialVoucher) {
      sharedDraftHook.initDraft(
        initialVoucher.voucherType,
        alterMode ? ({ ...initialVoucher, _alterMode: true } as any) : initialVoucher,
        '2026-03-31'
      );
    }
  }, [initialVoucher, alterMode]);
  return <VoucherView />;
};

describe('Phase 24: Sales / Purchase Voucher Ergonomics Upgrade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('computes accurate weekday names from ISO dates', () => {
    expect(getIsoWeekday('2026-03-31')).toBe('Tuesday');
    expect(getIsoWeekday('2026-04-01')).toBe('Wednesday');
    expect(getIsoWeekday('2025-04-01')).toBe('Tuesday');
    expect(getIsoWeekday('')).toBe('');
  });

  it('renders Sales 1595 (13 items) with Tuesday beside date and pinned sticky totals matching Tally', () => {
    render(<Harness initialVoucher={SALES_1595_FULL} />);

    // Weekday beside date box
    expect(screen.getByTestId('voucher-date-weekday').textContent).toBe('Tuesday');

    // Line item count cue + Sales Ledger & Cur Bal visible (opening 82,43,446.23 + 5,456.00 = 82,48,902.23 Cr)
    expect(screen.getByTestId('voucher-item-count').textContent).toBe('13 items');
    expect(screen.getByDisplayValue('GST STATE SAIES @18%')).toBeTruthy();
    expect(screen.getByText(/₹82,48,902\.23 Cr/i)).toBeTruthy();

    // Pinned Sticky Totals Bar right above bottom Save bar
    expect(screen.getByTestId('sticky-summary-items').textContent).toContain('13');
    expect(screen.getByTestId('sticky-summary-qty').textContent).toBe('66.00 PCS');
    expect(screen.getByTestId('sticky-summary-taxable').textContent).toBe('₹5,456.00');
    expect(screen.getByTestId('invoice-sticky-summary-bar').textContent).toContain('₹491.04');
    expect(screen.getByTestId('sticky-summary-roundoff').textContent).toBe('-₹0.08');
    expect(screen.getByTestId('sticky-summary-net').textContent).toBe('₹6,438.00');
  });

  it('supports mixed units and live taxable + GST + round-off totals in Alter Mode', () => {
    const liveVoucher: Voucher = {
      ...SALES_1595_FULL,
      id: 'vch_live_mix',
      voucherNumber: '1607',
      entries: [],
      stockEntries: [
        {
          id: 'm1', itemId: 'itm_1', itemName: '15wt MB Panel', hsnCode: '940540',
          qty: 5, qtyMilli: 5000, unitSymbol: 'PCS', ratePaise: 10000, amountPaise: 50000,
          gstRatePercent: 18, cgstPaise: 4500, sgstPaise: 4500, igstPaise: 0, totalPaise: 59000
        },
        {
          id: 'm2', itemId: 'itm_2', itemName: 'Current Tape', hsnCode: '391990',
          qty: 2.5, qtyMilli: 2500, unitSymbol: 'KG', ratePaise: 20000, amountPaise: 50000,
          gstRatePercent: 18, cgstPaise: 4500, sgstPaise: 4500, igstPaise: 0, totalPaise: 59000
        }
      ]
    };

    render(<Harness initialVoucher={liveVoucher} alterMode={true} />);

    act(() => {
      sharedDraftHook.updateDraft({ roundOffPaise: 0 });
    });

    expect(screen.getByTestId('voucher-item-count').textContent).toBe('2 items');
    expect(screen.getByTestId('sticky-summary-qty').textContent).toBe('5.00 PCS + 2.50 KG');
    expect(screen.getByTestId('sticky-summary-taxable').textContent).toBe('₹1,000.00');
    expect(screen.getByTestId('invoice-sticky-summary-bar').textContent).toContain('CGST: ₹90.00');
    expect(screen.getByTestId('invoice-sticky-summary-bar').textContent).toContain('SGST: ₹90.00');
    expect(screen.getByTestId('sticky-summary-net').textContent).toBe('₹1,180.00');
  });
});
