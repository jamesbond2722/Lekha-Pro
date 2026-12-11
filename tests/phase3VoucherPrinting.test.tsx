// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../src/components/print/ThermalReceiptPrint';
import { DayBookView } from '../src/components/reports/DayBookView';
import { getVoucherPrintMeta } from '../src/components/print/printDocumentConfig';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import type { Voucher } from '../src/types';

let mockPrintVoucher: Voucher | null = null;
let mockPrintMode: 'taxInvoice' | 'thermal' = 'taxInvoice';
let mockVouchersList: Voucher[] = [];

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: {
      id: 'c1',
      name: 'Shohib Enterprises',
      state: 'Karnataka',
      stateCode: '29',
      gstin: ''
    },
    activeTab: { id: 'tab_day', title: 'Day Book', view: 'daybook', metadata: {} },
    vouchers: mockVouchersList,
    periodFrom: '2026-04-01',
    periodTo: '2027-03-31',
    currentDate: '2026-11-25',
    printVoucher: mockPrintVoucher,
    setPrintVoucher: vi.fn(),
    printMode: mockPrintMode,
    setPrintMode: vi.fn(),
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS },
    setActiveView: vi.fn(),
    openVoucherModal: vi.fn(),
    deleteVoucher: vi.fn()
  })
}));

afterEach(() => {
  cleanup();
  mockPrintVoucher = null;
  mockPrintMode = 'taxInvoice';
  mockVouchersList = [];
  vi.clearAllMocks();
});

const contraVoucher: Voucher = {
  id: 'v_cnt',
  companyId: 'c1',
  voucherNumber: 'CNT/26-27/0001',
  voucherType: 'Contra',
  date: '2026-11-25',
  narration: 'Cash deposited into Bank Account',
  entries: [
    { id: 'e1', ledgerId: 'l_bank', ledgerName: 'Bank Account', type: 'Dr', amountPaise: 100000 },
    { id: 'e2', ledgerId: 'l_cash', ledgerName: 'Cash', type: 'Cr', amountPaise: 100000 }
  ],
  subtotalPaise: 100000,
  cgstTotalPaise: 0,
  sgstTotalPaise: 0,
  igstTotalPaise: 0,
  roundOffPaise: 0,
  totalAmountPaise: 100000,
  isInterState: false,
  createdAt: '2026-11-25',
  updatedAt: '2026-11-25'
};

const salesVoucher: Voucher = {
  ...contraVoucher,
  id: 'v_sls',
  voucherNumber: 'INV/26-27/0001',
  voucherType: 'Sales',
  partyName: 'Sharma Traders',
  entries: [
    { id: 'e3', ledgerId: 'l_party', ledgerName: 'Sharma Traders', type: 'Dr', amountPaise: 118000 },
    { id: 'e4', ledgerId: 'l_sales', ledgerName: 'Sales Account', type: 'Cr', amountPaise: 100000 }
  ],
  stockEntries: [
    {
      id: 's1',
      itemId: 'i1',
      itemName: 'LED Bulb 9W',
      hsnCode: '8539',
      qtyMilli: 10000,
      unitSymbol: 'PCS',
      ratePaise: 10000,
      amountPaise: 100000,
      gstRatePercent: 18,
      cgstPaise: 9000,
      sgstPaise: 9000,
      igstPaise: 0,
      totalPaise: 118000
    }
  ],
  cgstTotalPaise: 9000,
  sgstTotalPaise: 9000,
  totalAmountPaise: 118000
};

describe('Phase 3: Voucher-type print templates', () => {
  it('prints Contra as CONTRA VOUCHER without TAX INVOICE, HSN, Qty, or Counter Cash', () => {
    mockPrintVoucher = contraVoucher;
    mockPrintMode = 'taxInvoice';

    render(<TaxInvoicePrint />);
    const text = document.body.textContent || '';
    expect(text).toContain('CONTRA VOUCHER');
    expect(text).toContain('Bank Account');
    expect(text).toContain('Cash');
    expect(text).toContain('Rupees One Thousand Only');
    expect(text).not.toContain('TAX INVOICE');
    expect(text).not.toContain('9983');
    expect(text).not.toContain('Counter Customer');
  });

  it('prints Payment, Receipt, Journal, Purchase, Credit Note, and Debit Note with exact document headings', () => {
    for (const [voucherType, expectedHeading] of [
      ['Payment', 'PAYMENT VOUCHER'],
      ['Receipt', 'RECEIPT VOUCHER'],
      ['Journal', 'JOURNAL VOUCHER'],
      ['Purchase', 'PURCHASE VOUCHER'],
      ['Credit Note', 'CREDIT NOTE'],
      ['Debit Note', 'DEBIT NOTE']
    ] as const) {
      mockPrintVoucher = { ...contraVoucher, voucherType, voucherNumber: `${voucherType}/001` };
      mockPrintMode = 'taxInvoice';
      render(<TaxInvoicePrint />);
      expect(document.body.textContent).toContain(expectedHeading);
      cleanup();
    }
  });

  it('renders Tax Invoice on Sales and hides Thermal POS / Qty x Rate / THANK YOU on non-Sales thermal slips', () => {
    mockPrintVoucher = salesVoucher;
    mockPrintMode = 'taxInvoice';
    render(<TaxInvoicePrint />);
    expect(document.body.textContent).toContain('TAX INVOICE');
    expect(document.body.textContent).toContain('LED Bulb 9W');
    expect(document.body.textContent).toContain('8539');
    cleanup();

    mockPrintVoucher = contraVoucher;
    mockPrintMode = 'thermal';
    render(<ThermalReceiptPrint />);
    expect(document.body.textContent).toContain('CONTRA VOUCHER');
    expect(document.body.textContent).not.toContain('Qty x Rate');
    expect(document.body.textContent).not.toContain('Counter Cash');
    expect(document.body.textContent).not.toContain('THANK YOU');
  });

  it('shows Thermal POS button in DayBook only for Sales and Receipt vouchers', () => {
    expect(getVoucherPrintMeta(contraVoucher).supportsThermal).toBe(false);
    expect(getVoucherPrintMeta(salesVoucher).supportsThermal).toBe(true);

    mockVouchersList = [contraVoucher];
    render(<DayBookView />);
    expect(screen.queryByTitle(/Print Thermal/i)).toBeNull();
    expect(screen.getByTitle('Print Contra Voucher')).toBeTruthy();
    cleanup();

    mockVouchersList = [salesVoucher];
    render(<DayBookView />);
    expect(screen.getByTitle('Print Thermal POS Receipt')).toBeTruthy();
    expect(screen.getByTitle('Print Tax Invoice (A4)')).toBeTruthy();
  });
});
