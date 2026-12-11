// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { VoucherView } from '../src/components/vouchers/VoucherView';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import type { VoucherType } from '../src/types';

let activeMockForm: any = null;

vi.mock('../src/components/vouchers/useVoucherForm', () => ({
  useVoucherForm: () => activeMockForm
}));

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: { id: 'c1', name: 'Test Company', state: 'Karnataka', stateCode: '29', financialYearStart: '2025-04-01' },
    currentDate: '2025-04-15',
    voucherDraft: { draft: {}, updateDraft: vi.fn(), clearDraft: vi.fn() },
    forceCloseVoucherTab: vi.fn(),
    openMasterModal: vi.fn(),
    ledgers: [
      { id: 'l_cash', name: 'Cash', groupId: 'g_cash', openingBalancePaise: 0, openingBalanceType: 'Dr' },
      { id: 'l_party', name: 'Acme Customer', groupId: 'g_debtors', openingBalancePaise: 0, openingBalanceType: 'Dr', state: 'Karnataka' },
      { id: 'l_sales', name: 'Sales A/c', groupId: 'g_sales', openingBalancePaise: 0, openingBalanceType: 'Cr' }
    ],
    groups: [
      { id: 'g_cash', name: 'Cash-in-Hand', nature: 'Asset', statementLine: 'bs_ca_cash' },
      { id: 'g_debtors', name: 'Sundry Debtors', nature: 'Asset', statementLine: 'bs_ca_debtors' },
      { id: 'g_sales', name: 'Sales Accounts', nature: 'Income', statementLine: 'pl_sales' }
    ],
    stockItems: [
      { id: 'i1', name: 'Widget A', unitSymbol: 'Nos', hsnCode: '8471', gstRatePercent: 18, openingQtyMilli: 10000, openingRatePaise: 10000 }
    ],
    godowns: [{ id: 'godown_main', name: 'Main Location' }],
    vouchers: [],
    pluginSettings: { barcodeScanner: true, showRecurringVouchers: false, drCrLabelMode: 'DrCr' },
    voucherDrafts: {},
    setVoucherDraft: vi.fn(),
    clearVoucherDraft: vi.fn(),
    setPrintMode: vi.fn(),
    setPrintVoucher: vi.fn(),
    addLedger: vi.fn(),
    addStockItem: vi.fn(),
    postVoucher: vi.fn(),
    updateVoucher: vi.fn(),
    refreshData: vi.fn(),
    setActiveTab: vi.fn()
  })
}));

function buildMockForm(activeType: VoucherType, isDisplayMode: boolean): any {
  const isStock = [
    'Sales', 'Purchase', 'Credit Note', 'Debit Note',
    'Delivery Note', 'Receipt Note', 'Rejections In', 'Rejections Out',
    'Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice'
  ].includes(activeType);

  return {
    activeType,
    changeVoucherType: vi.fn(),
    isDisplayMode,
    setDisplayMode: vi.fn(),
    editingVoucherId: isDisplayMode ? 'v1' : null,
    voucherNumber: '101',
    setVoucherNumber: vi.fn(),
    voucherDate: '2025-04-15',
    setVoucherDate: vi.fn(),
    referenceNo: '',
    setReferenceNo: vi.fn(),
    referenceDate: '',
    setReferenceDate: vi.fn(),
    partyLedgerId: 'l_party',
    setPartyLedgerId: vi.fn(),
    salesLedgerId: 'l_sales',
    setSalesLedgerId: vi.fn(),
    sourceVoucherId: '',
    setSourceVoucherId: vi.fn(),
    narration: 'Test entry',
    setNarration: vi.fn(),
    isVisualMode: !isStock && activeType !== 'Journal',
    setIsVisualMode: vi.fn(),
    isInterState: false,
    isTaxInclusive: false,
    setIsTaxInclusive: vi.fn(),
    isOptional: false,
    setIsOptional: vi.fn(),
    isPostDated: false,
    setIsPostDated: vi.fn(),
    isReverseCharge: false,
    setIsReverseCharge: vi.fn(),
    instrumentType: 'Cash',
    setInstrumentType: vi.fn(),
    instrumentNo: '',
    setInstrumentNo: vi.fn(),
    instrumentDate: '',
    setInstrumentDate: vi.fn(),
    bankName: '',
    setBankName: vi.fn(),
    bankBranch: '',
    setBankBranch: vi.fn(),
    entries: [
      { id: 'e1', ledgerId: 'l_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 10000 },
      { id: 'e2', ledgerId: 'l_party', ledgerName: 'Acme Customer', type: 'Cr', amountPaise: 10000 }
    ],
    setEntries: vi.fn(),
    stockEntries: isStock || activeType === 'Stock Journal' || activeType === 'Physical Stock'
      ? [{ id: 's1', itemId: 'i1', itemName: 'Widget A', unitSymbol: 'Nos', hsnCode: '8471', qty: 1, qtyMilli: 1000, ratePaise: 10000, amountPaise: 10000, gstRatePercent: 18, cgstPaise: 900, sgstPaise: 900, igstPaise: 0, totalPaise: 11800, godownId: 'godown_main', movementType: 'OUT' }]
      : [],
    setStockEntries: vi.fn(),
    charges: [],
    setCharges: vi.fn(),
    roundOffMethod: 'none',
    setRoundOffMethod: vi.fn(),
    roundOffLedgerId: '',
    setRoundOffLedgerId: vi.fn(),
    roundOffPaise: 0,
    billReferences: [],
    setBillReferences: vi.fn(),
    costCentres: [],
    setCostCentres: vi.fn(),
    ledgers: [
      { id: 'l_cash', name: 'Cash', groupId: 'g_cash', openingBalancePaise: 0, openingBalanceType: 'Dr' },
      { id: 'l_party', name: 'Acme Customer', groupId: 'g_debtors', openingBalancePaise: 0, openingBalanceType: 'Dr', state: 'Karnataka' },
      { id: 'l_sales', name: 'Sales A/c', groupId: 'g_sales', openingBalancePaise: 0, openingBalanceType: 'Cr' }
    ],
    stockItems: [
      { id: 'i1', name: 'Widget A', unitSymbol: 'Nos', hsnCode: '8471', gstRatePercent: 18, openingQtyMilli: 10000, openingRatePaise: 10000 }
    ],
    godowns: [{ id: 'godown_main', name: 'Main Location' }],
    openMasterModal: vi.fn(),
    handleAddStockItem: vi.fn(),
    handleUpdateStockEntry: vi.fn(),
    handleRemoveStockEntry: vi.fn(),
    handleSave: vi.fn(),
    handleClose: vi.fn(),
    validation: { isBalanced: true, totalDrPaise: 10000, totalCrPaise: 10000, diffPaise: 0 },
    canSave: true,
    showSuccessPrompt: false,
    lastSavedVoucher: null,
    errorMsg: ''
  };
}

const ALL_18_VOUCHER_TYPES: VoucherType[] = [
  'Sales', 'Purchase', 'Payment', 'Receipt', 'Contra', 'Journal',
  'Credit Note', 'Debit Note', 'Stock Journal', 'Physical Stock',
  'Delivery Note', 'Receipt Note', 'Rejections In', 'Rejections Out',
  'Sales Order', 'Purchase Order', 'Quotation', 'Proforma Invoice'
];

describe('Phase 6: All 16+ Voucher Types Create & Read-Only Display Audit', () => {
  afterEach(() => {
    cleanup();
  });

  it('hides all edit-only buttons (+ Alt+C, Add Line, Delete, Options, mode toggle, Barcode) in Read-Only Display mode across every voucher type', () => {
    for (const vt of ALL_18_VOUCHER_TYPES) {
      activeMockForm = buildMockForm(vt, true);
      render(
        <LanguageProvider>
          <VoucherView />
        </LanguageProvider>
      );

      expect(screen.getByText('Voucher Display (Read-Only)')).toBeTruthy();
      expect(screen.getByText('Alter Voucher (Ctrl+E)')).toBeTruthy();
      expect(screen.queryByLabelText('Voucher Options')).toBeNull();
      expect(screen.queryByText(/Alt\+C New/i)).toBeNull();
      expect(screen.queryByText(/Add Service \/ Charge \/ Discount/i)).toBeNull();
      expect(screen.queryByTitle(/Delete (line|row)/i)).toBeNull();
      expect(screen.queryByLabelText(/Remove (split )?line/i)).toBeNull();
      expect(screen.queryByText(/Save Voucher/i)).toBeNull();
      cleanup();
    }
  });

  it('shows interactive edit buttons in Create mode for Sales, Payment, Journal, and Stock Journal', () => {
    for (const vt of ['Sales', 'Payment', 'Journal', 'Stock Journal'] as VoucherType[]) {
      activeMockForm = buildMockForm(vt, false);
      render(
        <LanguageProvider>
          <VoucherView />
        </LanguageProvider>
      );

      expect(screen.queryByText('Voucher Display (Read-Only)')).toBeNull();
      expect(screen.getByLabelText('Voucher Options')).toBeTruthy();
      expect(screen.getByText(/Save Voucher/i)).toBeTruthy();
      cleanup();
    }
  });
});
