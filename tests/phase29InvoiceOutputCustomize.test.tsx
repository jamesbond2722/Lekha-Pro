// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import {
  computePartyPreviousBalancePaise,
  getPresetOptions,
  loadInvoicePrintPrefs,
  saveInvoicePrintPrefs
} from '../src/components/print/invoiceOutputConfig';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import type { Company, Ledger, Voucher } from '../src/types';

const mockSetPrintVoucher = vi.fn();
const mockSetPrintMode = vi.fn();
const mockGetAppSettings = vi.fn(async () => ({ success: true, data: {} }));
const mockSetAppSetting = vi.fn(async () => ({ success: true }));
let activeVoucher: Voucher | null = null;

const COMPANY: Company = {
  id: 'c1',
  name: 'M.S.AGENCIES',
  address: 'Challakere, Karnataka',
  gstin: '29CJTPS8438Q1ZQ',
  state: 'Karnataka',
  stateCode: '29',
  financialYearStart: '2025-04-01',
  financialYearEnd: '2026-03-31',
  booksBeginningFrom: '2025-04-01',
  baseCurrencySymbol: '₹'
};

const LEDGERS: Ledger[] = [
  {
    id: 'l_party',
    companyId: 'c1',
    name: 'Shree Traders',
    groupId: 'g_debtors',
    openingBalancePaise: 150000,
    openingBalanceType: 'Dr',
    isActive: true
  },
  {
    id: 'l_sales',
    companyId: 'c1',
    name: 'Sales A/c',
    groupId: 'g_sales',
    openingBalancePaise: 0,
    openingBalanceType: 'Cr',
    isActive: true
  }
];

const PRIOR_VOUCHER: Voucher = {
  id: 'v_prev',
  companyId: 'c1',
  voucherNumber: 'INV-001',
  voucherType: 'Sales',
  date: '2026-03-10',
  partyLedgerId: 'l_party',
  partyName: 'Shree Traders',
  isInterState: false,
  narration: 'Earlier bill',
  subtotalPaise: 50000,
  cgstTotalPaise: 0,
  sgstTotalPaise: 0,
  igstTotalPaise: 0,
  roundOffPaise: 0,
  totalAmountPaise: 50000,
  createdAt: '2026-03-10',
  updatedAt: '2026-03-10',
  entries: [
    { id: 'e1', ledgerId: 'l_party', ledgerName: 'Shree Traders', type: 'Dr', amountPaise: 50000 },
    { id: 'e2', ledgerId: 'l_sales', ledgerName: 'Sales A/c', type: 'Cr', amountPaise: 50000 }
  ]
};

function makeMinimalInvoice(): Voucher {
  return {
    id: 'v_cur',
    companyId: 'c1',
    voucherNumber: 'INV-002',
    voucherType: 'Sales',
    date: '2026-03-20',
    partyLedgerId: 'l_party',
    partyName: 'Shree Traders',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: false,
    narration: 'Counter invoice',
    subtotalPaise: 100000,
    cgstTotalPaise: 9000,
    sgstTotalPaise: 9000,
    igstTotalPaise: 0,
    roundOffPaise: 0,
    totalAmountPaise: 118000,
    createdAt: '2026-03-20',
    updatedAt: '2026-03-20',
    entries: [
      { id: 'ec1', ledgerId: 'l_party', ledgerName: 'Shree Traders', type: 'Dr', amountPaise: 118000 },
      { id: 'ec2', ledgerId: 'l_sales', ledgerName: 'Sales A/c', type: 'Cr', amountPaise: 100000 }
    ],
    stockEntries: [
      {
        id: 's1',
        itemId: 'i1',
        itemName: 'Steel Pipe',
        hsnCode: '7306',
        qty: 2,
        qtyMilli: 2000,
        unitSymbol: 'PCS',
        ratePaise: 50000,
        amountPaise: 100000,
        gstRatePercent: 18,
        cgstPaise: 9000,
        sgstPaise: 9000,
        igstPaise: 0,
        totalPaise: 118000
      }
    ]
  };
}

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: COMPANY,
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS, whatsappShare: false, showBankOnInvoice: true },
    printVoucher: activeVoucher,
    setPrintVoucher: mockSetPrintVoucher,
    printMode: 'taxInvoice',
    setPrintMode: mockSetPrintMode,
    ledgers: LEDGERS,
    vouchers: [PRIOR_VOUCHER, makeMinimalInvoice()]
  })
}));

beforeEach(() => {
  (window as any).lekhaDb = {
    getAppSettings: mockGetAppSettings,
    setAppSetting: mockSetAppSetting
  };
  (window as any).electronAPI = {
    savePdf: vi.fn(async () => ({ success: true, filePath: 'C:/tmp/Sales_INV-002.pdf' }))
  };
});

afterEach(() => {
  cleanup();
  activeVoucher = null;
  delete (window as any).lekhaDb;
  delete (window as any).electronAPI;
  vi.clearAllMocks();
});

describe('Phase 29: Adaptive Invoice Output, F12 Live Customize & Save PDF', () => {
  it('auto-hides empty dispatch dash fields by default and reveals them under Detailed Dispatch', async () => {
    activeVoucher = makeMinimalInvoice();
    render(<TaxInvoicePrint />);

    const dispatchGrid = screen.getByTestId('invoice-dispatch-grid');
    expect(within(dispatchGrid).queryByText('Delivery Note')).toBeNull();
    expect(within(dispatchGrid).queryByText("Buyer's Order No.")).toBeNull();
    expect(within(dispatchGrid).getByText('INV-002')).toBeTruthy();

    // Open Customize Output with F12
    fireEvent.keyDown(window, { key: 'F12' });
    const panel = screen.getByTestId('print-config-panel');
    expect(panel).toBeTruthy();

    // Switch to Detailed Dispatch preset
    fireEvent.click(within(panel).getByRole('button', { name: 'Detailed Dispatch' }));
    expect(within(dispatchGrid).getByText('Delivery Note')).toBeTruthy();
    expect(within(dispatchGrid).getByText("Buyer's Order No.")).toBeTruthy();
    expect(screen.getByTestId('invoice-previous-balance').textContent).toContain('2,000.00');
    expect(screen.getByTestId('invoice-previous-balance').textContent).toContain('3,180.00');
  });

  it('switches to Clean Retail Bill preset cleanly and supports Esc to close only Customize panel', () => {
    activeVoucher = makeMinimalInvoice();
    render(<TaxInvoicePrint />);

    expect(screen.getByTestId('invoice-consignee-block')).toBeTruthy();
    expect(screen.getByTestId('invoice-hsn-summary')).toBeTruthy();
    expect(screen.getAllByText('HSN/SAC').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByTestId('print-customize-btn'));
    const panel = screen.getByTestId('print-config-panel');

    fireEvent.click(within(panel).getByRole('button', { name: 'Clean Retail Bill' }));
    expect(screen.queryByTestId('invoice-consignee-block')).toBeNull();
    expect(screen.queryByTestId('invoice-hsn-summary')).toBeNull();
    expect(screen.queryByText('HSN/SAC')).toBeNull();

    // Esc inside Customize panel closes panel without closing Print Preview
    fireEvent.keyDown(panel, { key: 'Escape' });
    expect(screen.queryByTestId('print-config-panel')).toBeNull();
    expect(mockSetPrintVoucher).not.toHaveBeenCalled();
  });

  it('triggers Electron native Save PDF IPC and displays status toast', async () => {
    activeVoucher = makeMinimalInvoice();
    render(<TaxInvoicePrint />);

    fireEvent.click(screen.getByTestId('print-save-pdf-btn'));
    await waitFor(() => {
      expect((window as any).electronAPI.savePdf).toHaveBeenCalledWith({
        suggestedFileName: 'INV_INV-002_Shree_Traders.pdf',
        pageSize: 'A4',
        landscape: false
      });
    });
    expect(screen.getByTestId('print-pdf-status').textContent).toContain('PDF saved');
  });

  it('persists preferences to SQLite app_settings and computes integer-paise party previous balance', async () => {
    const custom = { ...getPresetOptions('clean_retail', DEFAULT_PLUGIN_SETTINGS), showPreviousBalance: true };
    await saveInvoicePrintPrefs(custom);
    expect(mockSetAppSetting).toHaveBeenCalledTimes(1);

    mockGetAppSettings.mockResolvedValueOnce({
      success: true,
      data: { invoice_print_prefs: JSON.stringify(custom) }
    });
    const loaded = await loadInvoicePrintPrefs(DEFAULT_PLUGIN_SETTINGS);
    expect(loaded.preset).toBe('clean_retail');
    expect(loaded.showConsignee).toBe(false);
    expect(loaded.showPreviousBalance).toBe(true);

    const prevPaise = computePartyPreviousBalancePaise(makeMinimalInvoice(), LEDGERS, [PRIOR_VOUCHER, makeMinimalInvoice()]);
    expect(prevPaise).toBe(200000);
  });
});
