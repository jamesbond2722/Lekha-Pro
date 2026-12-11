// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { buildInvoiceHsnSummary } from '../src/components/print/InvoiceHsnSummary';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import type { Company, Voucher } from '../src/types';

const mockSetPrintVoucher = vi.fn();
let activeVoucher: Voucher | null = null;

const COMPANY: Company = {
  id: 'c1',
  name: 'M.S.AGENCIES',
  address: 'KHATA NO.281/264/689/G, 1ST CROSS, BALLARI ROAD, CHALLAKERE',
  gstin: '29CJTPS8438Q1ZQ',
  state: 'Karnataka',
  stateCode: '29',
  panNumber: 'CJTPS9838Q',
  phone: '',
  email: '',
  financialYearStart: '2025-04-01',
  financialYearEnd: '2026-03-31',
  booksBeginningFrom: '2025-04-01',
  baseCurrencySymbol: '₹'
};

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    activeCompany: COMPANY,
    pluginSettings: { ...DEFAULT_PLUGIN_SETTINGS, whatsappShare: false, showBankOnInvoice: true },
    printVoucher: activeVoucher,
    setPrintVoucher: mockSetPrintVoucher,
    printMode: 'taxInvoice'
  })
}));

afterEach(() => {
  cleanup();
  activeVoucher = null;
  vi.clearAllMocks();
});

// 11 lines totaling 13.00 PCS, ₹7,830.00 subtotal + CGST 704.70 + SGST 704.70 - Round Off 0.40 = ₹9,239.00
function makeInvoice1607(): Voucher {
  const lines = [
    { name: '1" CPVC SDR Pipes IM', hsn: '39172390', qty: 3, rate: 40000 },
    { name: 'Wall Show Lite 655-647', hsn: '9405', qty: 2, rate: 22000 },
    { name: 'ORI Wall Mixer Legs', hsn: '84818020', qty: 1, rate: 24000 },
    { name: 'Single Pc White Comod', hsn: '69101020', qty: 1, rate: 425000 },
    { name: 'Tee 1 Inch', hsn: '39172390', qty: 1, rate: 20000 },
    { name: 'Elbow 1 Inch', hsn: '39172390', qty: 1, rate: 20000 },
    { name: 'Coupler 1 Inch', hsn: '39172390', qty: 1, rate: 20000 },
    { name: 'End Cap 1 Inch', hsn: '39172390', qty: 1, rate: 20000 },
    { name: 'Valve 1 Inch', hsn: '84818020', qty: 1, rate: 24000 },
    { name: 'Solvent Cement', hsn: '3506', qty: 0.5, rate: 50000 },
    { name: 'Washer Set', hsn: '4016', qty: 0.5, rate: 82000 }
  ];
  const stockEntries = lines.map((l, i) => {
    const qtyMilli = Math.round(l.qty * 1000);
    const amt = Math.round((qtyMilli * l.rate) / 1000);
    const halfTax = Math.round((amt * 9) / 100);
    return {
      id: `se_${i}`,
      itemId: `itm_${i}`,
      itemName: l.name,
      hsnCode: l.hsn,
      qty: l.qty,
      qtyMilli,
      unitSymbol: 'PCS',
      ratePaise: l.rate,
      amountPaise: amt,
      gstRatePercent: 18,
      cgstPaise: halfTax,
      sgstPaise: halfTax,
      igstPaise: 0,
      totalPaise: amt + halfTax * 2
    };
  });

  return {
    id: 'vch_1607',
    companyId: 'c1',
    voucherNumber: '1607',
    voucherType: 'Sales',
    date: '2026-03-31',
    referenceNo: 'ORD-77',
    referenceDate: '2026-03-30',
    instrumentType: 'UPI',
    transporterId: 'VRL Logistics',
    vehicleNumber: 'KA01AA1234',
    ewayBillNo: 'EWB9988',
    partyName: 'Cash',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: false,
    narration: '',
    subtotalPaise: 783000,
    cgstTotalPaise: 70470,
    sgstTotalPaise: 70470,
    igstTotalPaise: 0,
    roundOffPaise: -40,
    totalAmountPaise: 923900,
    createdAt: '2026-03-31',
    updatedAt: '2026-03-31',
    entries: [
      { id: 've1', ledgerId: 'l_cash', ledgerName: 'Cash', type: 'Dr', amountPaise: 923900 },
      { id: 've2', ledgerId: 'l_sales', ledgerName: 'GST STATE SAIES @18%', type: 'Cr', amountPaise: 783000 },
      { id: 've3', ledgerId: 'l_cgst', ledgerName: 'CGST @9%', type: 'Cr', amountPaise: 70470 },
      { id: 've4', ledgerId: 'l_sgst', ledgerName: 'SGST@9%', type: 'Cr', amountPaise: 70470 },
      { id: 've5', ledgerId: 'l_ro', ledgerName: 'ROUND OFF', type: 'Dr', amountPaise: 40 }
    ],
    stockEntries
  };
}

describe('Phase 25: Statutory A4 Tax Invoice & Multi-Page Zoom Preview', () => {
  it('renders Consignee (Ship to), Buyer (Bill to), commercial dispatch grid, 13.00 PCS, ROUND OFF (-)0.40, 2-tier HSN, Tax in Words & Page 1 of 2 navigation', () => {
    activeVoucher = makeInvoice1607();
    render(<TaxInvoicePrint />);

    // Page indicator & Zoom toolbar
    expect(screen.getByTestId('print-page-indicator').textContent).toBe('Page 1 of 2');
    const page1 = screen.getByTestId('invoice-a4-page-1');
    const page2 = screen.getByTestId('invoice-a4-page-2');
    expect(page1.className).toContain('block');
    expect(page2.className).toContain('hidden');

    expect(within(page1).getByTestId('invoice-consignee-block').textContent).toContain('Consignee (Ship to)');
    expect(within(page1).getByTestId('invoice-buyer-block').textContent).toContain('Buyer (Bill to)');
    expect(within(page1).getByText('Mode/Terms of Payment')).toBeTruthy();
    expect(within(page1).getByText('VRL Logistics')).toBeTruthy();
    expect(within(page1).getByText('EWB9988')).toBeTruthy();
    expect(within(page1).getByText(/Continued on next page/i)).toBeTruthy();

    // Navigate to Page 2 with PageDown key
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(screen.getByTestId('print-page-indicator').textContent).toBe('Page 2 of 2');
    expect(page1.className).toContain('hidden');
    expect(page2.className).toContain('block');

    // Page 2 shows Total Qty 13.00 PCS, Round Off (-)0.40, ₹9,239.00, 2-tier HSN, Tax Amount (in words), PAN, Computer Generated Invoice
    expect(within(page2).getByTestId('print-total-qty').textContent).toBe('13.00 PCS');
    expect(within(page2).getByText(/Less : ROUND OFF/i)).toBeTruthy();
    expect(within(page2).getByText('(-)0.40')).toBeTruthy();
    expect(within(page2).getAllByText('₹9,239.00').length).toBeGreaterThanOrEqual(2);
    expect(within(page2).getByTestId('invoice-hsn-summary').textContent).toContain('SGST/UTGST');
    expect(within(page2).getByTestId('invoice-tax-words').textContent).toContain('One Thousand Four Hundred Nine and Forty Paise Only');
    expect(within(page2).getAllByText(/CJTPS9838Q/).length).toBeGreaterThanOrEqual(1);
    expect(within(page2).getByText('This is a Computer Generated Invoice')).toBeTruthy();

    // Zoom selector switches cleanly & Home returns to Page 1
    fireEvent.change(screen.getByLabelText('Print Preview Zoom'), { target: { value: '125' } });
    expect((screen.getByLabelText('Print Preview Zoom') as HTMLSelectElement).value).toBe('125');
    fireEvent.keyDown(window, { key: 'Home' });
    expect(screen.getByTestId('print-page-indicator').textContent).toBe('Page 1 of 2');
  });

  it('always displays Total row in HSN summary even for a single HSN and attributes voucher-level GST when items have 0% rate', () => {
    const importedSingleHsn: Voucher = {
      ...makeInvoice1607(),
      stockEntries: [
        {
          id: 's_imp',
          itemId: 'i1',
          itemName: 'Imported Goods',
          hsnCode: '847330',
          qty: 5,
          qtyMilli: 5000,
          unitSymbol: 'PCS',
          ratePaise: 156600,
          amountPaise: 783000,
          gstRatePercent: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalPaise: 783000
        }
      ]
    };

    const hsnRows = buildInvoiceHsnSummary(importedSingleHsn);
    expect(hsnRows).toHaveLength(1);
    expect(hsnRows[0].cgstPaise).toBe(70470);
    expect(hsnRows[0].sgstPaise).toBe(70470);
    expect(hsnRows[0].totalTaxPaise).toBe(140940);
    expect(hsnRows[0].ratePercent).toBe(18);

    activeVoucher = importedSingleHsn;
    render(<TaxInvoicePrint />);
    const hsnBox = screen.getByTestId('invoice-hsn-summary');
    expect(hsnBox.textContent).toContain('Total');
    expect(hsnBox.textContent).toContain('1,409.40');
    expect(screen.getByTestId('invoice-tax-words').textContent).toContain('One Thousand Four Hundred Nine and Forty Paise Only');
  });
});
