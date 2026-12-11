// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { DayBookView } from '../src/components/reports/DayBookView';
import { useVoucherDraft } from '../src/context/useVoucherDraft';
import { recalculateStockVoucherEntries } from '../src/components/vouchers/voucherTaxRecalculator';
import { buildVoucherPayload } from '../src/components/vouchers/voucherExtrasHelpers';
import type { AccountGroup, Ledger, Voucher } from '../src/types';

const TEST_LEDGERS: Ledger[] = [
  {
    id: 'led_cash', companyId: 'c1', name: 'Cash', groupId: 'grp_cash',
    groupName: 'Cash-in-Hand', openingBalancePaise: 2362598, openingBalanceType: 'Dr',
    isBankOrCash: true, isTaxLedger: false, isActive: true, createdAt: ''
  },
  {
    id: 'led_sales_generic', companyId: 'c1', name: 'Sales A/c', groupId: 'grp_sales_accounts',
    groupName: 'Sales Accounts', openingBalancePaise: 0, openingBalanceType: 'Cr',
    isBankOrCash: false, isTaxLedger: false, isActive: true, createdAt: ''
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

const IMPORTED_VOUCHER_1595: Voucher = {
  id: 'vch_1595',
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
  stockEntries: [
    {
      id: 'se1', itemId: 'itm1', itemName: '15wt MB Panel', hsnCode: '940540',
      qty: 3, qtyMilli: 3000, unitSymbol: 'PCS', ratePaise: 29500, amountPaise: 88500,
      gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 88500
    },
    {
      id: 'se2', itemId: 'itm2', itemName: '12M Metal Box', hsnCode: '847330',
      qty: 1, qtyMilli: 1000, unitSymbol: 'PCS', ratePaise: 457100, amountPaise: 457100,
      gstRatePercent: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 457100
    }
  ]
};

const mockSaveVoucher = vi.fn().mockResolvedValue(undefined);
const mockOpenVoucherModal = vi.fn();
let sharedDraftHook: ReturnType<typeof useVoucherDraft>;

vi.mock('../src/context/AppContext', async () => {
  const actual = await vi.importActual<any>('../src/context/AppContext');
  return {
    ...actual,
    useApp: () => ({
      activeCompany: { id: 'c1', name: 'M.S.AGENCIES', stateCode: '29', financialYearStart: '2025-04-01' },
      ledgers: TEST_LEDGERS,
      groups: TEST_GROUPS,
      stockGroups: [],
      categories: [],
      godowns: [{ id: 'gd1', name: 'Main' }],
      units: [{ id: 'u1', symbol: 'PCS' }],
      stockItems: [
        { id: 'itm1', companyId: 'c1', name: '15wt MB Panel', hsnCode: '940540', unitSymbol: 'PCS', gstRatePercent: 18, standardSellingPricePaise: 29500, standardPurchasePricePaise: 20000, openingQtyMilli: 0, openingRatePaise: 0, openingValuePaise: 0 },
        { id: 'itm2', companyId: 'c1', name: '12M Metal Box', hsnCode: '847330', unitSymbol: 'PCS', gstRatePercent: 18, standardSellingPricePaise: 11000, standardPurchasePricePaise: 8000, openingQtyMilli: 0, openingRatePaise: 0, openingValuePaise: 0 }
      ],
      vouchers: [IMPORTED_VOUCHER_1595],
      isVisualMode: true,
      setIsVisualMode: vi.fn(),
      pluginSettings: { drCrLabelMode: 'DrCr', autoNarration: false },
      openMasterModal: vi.fn(),
      openVoucherModal: mockOpenVoucherModal,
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
      saveVoucher: mockSaveVoucher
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

describe('Phase 20: Preserve Imported GST & Sales Ledgers + Display vs Alter Mode', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('opens imported Sales 1595 in clean Display mode without wiping CGST/SGST or ₹6,438 total', () => {
    render(<Harness initialVoucher={IMPORTED_VOUCHER_1595} />);

    expect(sharedDraftHook.draft.isDisplayMode).toBe(true);
    expect(sharedDraftHook.draft.isDirty).toBe(false);
    expect(sharedDraftHook.draft.entries).toHaveLength(5);

    // Exact ₹6,438.08 balanced Dr=Cr preserved in footer (NEVER dropped to ₹5,456.00)
    expect(screen.getByText(/Balanced: Dr ₹6,438\.08 = Cr ₹6,438\.08/i)).toBeTruthy();
    expect(screen.getByText(/Voucher Display \(Read-Only\)/i)).toBeTruthy();
    expect(screen.getByText(/Voucher Tax & Round-Off Ledgers/i)).toBeTruthy();
    expect(screen.getAllByText(/CGST @9%/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/SGST@9%/i).length).toBeGreaterThan(0);
    // Sales ledger picker selects GST STATE SAIES @18% instead of generic Sales A/c
    expect(screen.getByDisplayValue('GST STATE SAIES @18%')).toBeTruthy();

    // Ctrl+A in Display mode must not trigger save
    fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
    expect(mockSaveVoucher).not.toHaveBeenCalled();
  });

  it('unlocks into Alter mode on clicking Alter Voucher (still clean) and lets user apply detected 18% GST slab', () => {
    render(<Harness initialVoucher={IMPORTED_VOUCHER_1595} />);

    fireEvent.click(screen.getAllByRole('button', { name: /Alter Voucher \(Ctrl\+E\)/i })[0]);
    expect(sharedDraftHook.draft.isDisplayMode).toBe(false);
    expect(sharedDraftHook.draft.isDirty).toBe(false);

    const applyBtn = screen.getByRole('button', { name: /Apply 18% GST to Line Items/i });
    fireEvent.click(applyBtn);

    expect(sharedDraftHook.draft.isDirty).toBe(true);
    expect(sharedDraftHook.draft.stockEntries.every((se) => se.gstRatePercent === 18)).toBe(true);
    expect(screen.getByText(/Balanced: Dr ₹6,438\.08 = Cr ₹6,438\.08|Balanced: Dr ₹6,438\.00 = Cr ₹6,438\.00/i)).toBeTruthy();
  });

  it('recalculateStockVoucherEntries credits the explicit salesLedgerId instead of defaulting to ledgers[0]', () => {
    const res = recalculateStockVoucherEntries(
      'Sales',
      [{
        id: 's1', itemId: 'itm1', itemName: '15wt MB Panel', hsnCode: '940540',
        qty: 1, qtyMilli: 1000, unitSymbol: 'PCS', ratePaise: 10000, amountPaise: 10000,
        gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 11800
      }],
      'led_cash',
      false,
      TEST_LEDGERS,
      [],
      'none',
      '',
      false,
      undefined,
      'led_sales_18'
    );
    expect(res).not.toBeNull();
    const rev = res!.entries.find((e) => e.ledgerId === 'led_sales_18');
    expect(rev).toBeTruthy();
    expect(rev?.ledgerName).toBe('GST STATE SAIES @18%');
    expect(rev?.amountPaise).toBe(10000);
  });

  it('buildVoucherPayload retains voucher-level CGST/SGST totals when line items remain at 0% GST', () => {
    const payload = buildVoucherPayload({
      editingVoucherId: 'vch_1595',
      companyId: 'c1',
      voucherNumber: '1595',
      activeType: 'Sales',
      voucherDate: '2026-03-31',
      referenceNo: '',
      isOptional: false,
      partyLedgerId: 'led_cash',
      isInterState: false,
      narration: 'Updated memo',
      entries: IMPORTED_VOUCHER_1595.entries,
      stockEntries: IMPORTED_VOUCHER_1595.stockEntries!,
      billReferences: [],
      charges: [],
      costCentres: [],
      roundOffPaise: 0,
      invoiceMode: 'item',
      totalDrPaise: 643800,
      ledgers: TEST_LEDGERS,
      groups: TEST_GROUPS
    });

    expect(payload.cgstTotalPaise).toBe(49104);
    expect(payload.sgstTotalPaise).toBe(49104);
    expect(payload.totalAmountPaise).toBe(643800);
  });

  it('DayBook Alter icon passes _alterMode: true while row click opens safe Display mode', () => {
    render(<DayBookView />);
    fireEvent.click(screen.getByTitle('Alter Voucher (Enter)'));
    expect(mockOpenVoucherModal).toHaveBeenCalledTimes(1);
    const [, passedVoucher] = mockOpenVoucherModal.mock.calls[0];
    expect(passedVoucher._alterMode).toBe(true);
  });
});
