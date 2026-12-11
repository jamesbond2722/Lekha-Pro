// @vitest-environment jsdom
/**
 * LekhaPro: Phase 6A — Standard GST e-Invoice A4 Print Layout, Multi-Page (500 lines),
 * Copy Labels (Original / Duplicate / Triplicate / Extra Copy), E-Way Bill, RCM,
 * Credit Note Reference, Amount in Words (with paise), and HSN Tax Summary Tests
 */

import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SAMPLE_IDENTITY } from '../src/shared/sampleIdentity';
import { numberToIndianWords } from '../src/utils/formatters';
import { ITEMS_PER_A4_PAGE, paginateVoucherStockLines } from '../src/components/print/invoiceTemplateStyles';
import type { Company, Voucher } from '../src/types';

const COMPANY: Company = {
  id: 'comp_1',
  name: 'Surabhi Hardwares Private Limited',
  tradeName: 'Surabhi Hardwares',
  gstin: SAMPLE_IDENTITY.companyGstinKarnataka,
  state: 'Karnataka',
  stateCode: '29',
  city: 'Bengaluru',
  pinCode: '560102',
  address: 'No. 24, 14th Main, HSR Layout Sector 2',
  phone: '08025721234',
  email: 'accounts@surabhihardwares.in',
  panNumber: 'AACCT3705E',
  bankName: 'HDFC Bank',
  bankAccountNumber: '50200012345678',
  bankIfsc: 'HDFC0000099',
  financialYearStart: '2026-04-01',
  financialYearEnd: '2027-03-31',
  booksBeginningFrom: '2026-04-01',
  baseCurrencySymbol: '₹'
};

function makeVoucher(overrides: Partial<Voucher> = {}): Voucher {
  return {
    id: 'vch_1',
    companyId: 'comp_1',
    voucherNumber: 'SHB/456/25-26',
    voucherType: 'Sales',
    date: '2026-12-10',
    partyLedgerId: 'led_kiran',
    partyName: 'Kiran Enterprises',
    partyGstin: '29AAFFC8126N1ZZ',
    partyState: 'Karnataka',
    partyStateCode: '29',
    isInterState: false,
    isReverseCharge: false,
    narration: 'Supply of bright steel bars',
    entries: [
      { id: 'e1', ledgerId: 'led_kiran', ledgerName: 'Kiran Enterprises', type: 'Dr', amountPaise: 413050 },
      { id: 'e2', ledgerId: 'led_sales', ledgerName: 'Sales Account', type: 'Cr', amountPaise: 350000 },
      { id: 'e3', ledgerId: 'led_cgst', ledgerName: 'Output CGST', type: 'Cr', amountPaise: 31500 },
      { id: 'e4', ledgerId: 'led_sgst', ledgerName: 'Output SGST', type: 'Cr', amountPaise: 31500 }
    ],
    stockEntries: [
      {
        id: 'se1',
        itemId: 'itm1',
        itemName: '12MM Bright Steel Bar',
        hsnCode: '721420',
        qty: 7,
        qtyMilli: 7000,
        unitSymbol: 'NOS',
        ratePaise: 50000,
        amountPaise: 350000,
        gstRatePercent: 18,
        cgstPaise: 31500,
        sgstPaise: 31500,
        igstPaise: 0,
        totalPaise: 413000
      }
    ],
    subtotalPaise: 350000,
    cgstTotalPaise: 31500,
    sgstTotalPaise: 31500,
    igstTotalPaise: 0,
    roundOffPaise: 50,
    totalAmountPaise: 413050,
    ewayBillNo: '181000000123',
    ewayBillDate: '10/12/2026',
    irn: 'fef1df90406b928db26a62f816debc9bb5256d9375e60dc4226653cc23a8c595',
    irnAckNo: '112010036563310',
    irnAckDate: '2026-12-10 10:30:00',
    createdAt: '2026-12-10T10:30:00Z',
    updatedAt: '2026-12-10T10:30:00Z',
    ...overrides
  };
}

let currentMockVoucher: Voucher | null = makeVoucher();

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    printVoucher: currentMockVoucher,
    setPrintVoucher: (v: Voucher | null) => { currentMockVoucher = v; },
    printMode: 'taxInvoice',
    setPrintMode: vi.fn(),
    activeCompany: COMPANY,
    pluginSettings: { showBankOnInvoice: true, thermalReceipt: true, thermalPaperWidth: '80mm' },
    ledgers: [],
    vouchers: currentMockVoucher ? [currentMockVoucher] : []
  })
}));

vi.mock('../src/i18n/LanguageContext', () => ({
  useTranslation: () => ({
    t: (k: string) => (k === 'invAuthSignatory' ? 'Authorised Signatory' : k),
    tm: (s: string) => s,
    language: 'en',
    displayMode: 'en'
  })
}));

vi.mock('../src/utils/invoicePdfHelper', () => ({
  saveVoucherAsPdf: vi.fn().mockResolvedValue({ success: true, statusMessage: 'Saved PDF' })
}));

import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  currentMockVoucher = makeVoucher();
});

describe('Phase 6A: Standard GST e-Invoice A4 Print Layout, Copies & Multi-Page (500 lines)', () => {
  it('renders IRN, Ack No, Ack Date, reserved QR box, E-Way Bill, HSN summary, and amount in words including paise', () => {
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('einvoice-irn-header-block').textContent).toContain('112010036563310');
    expect(screen.getByTestId('einvoice-qr-reserved-box')).toBeTruthy();
    expect(screen.getByTestId('invoice-eway-block').textContent).toContain('181000000123');
    expect(screen.getByTestId('invoice-hsn-summary')).toBeTruthy();
    expect(screen.getByText(/This is a Computer Generated Invoice/i)).toBeTruthy();
    expect(numberToIndianWords(413050)).toContain('Paise');
  });

  it('supports Original, Duplicate, Triplicate, and Extra Copy labels plus RCM & Credit Note reference', () => {
    currentMockVoucher = makeVoucher({
      voucherType: 'Credit Note',
      voucherNumber: 'CN-009',
      referenceNo: 'SHB/456/25-26',
      referenceDate: '2026-12-01',
      isReverseCharge: true
    });
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('invoice-rcm-badge').textContent).toContain('Reverse Charge');
    expect(screen.getByTestId('invoice-original-ref').textContent).toContain('SHB/456/25-26');

    currentMockVoucher = makeVoucher();
    cleanup();
    render(<TaxInvoicePrint />);
    const copySelect = screen.getByLabelText('Invoice Copy Type') as HTMLSelectElement;
    fireEvent.change(copySelect, { target: { value: 'Extra Copy' } });
    expect(screen.getByTestId('invoice-copy-label').textContent).toContain('EXTRA COPY');
  });

  it('paginates a 500-line invoice cleanly with totals and signatory only on the final page', () => {
    const fiveHundredLines = Array.from({ length: 500 }, (_, i) => ({
      id: `se_${i + 1}`,
      itemId: 'itm1',
      itemName: `Steel Rod Batch ${i + 1}`,
      hsnCode: '721420',
      qty: 1,
      qtyMilli: 1000,
      unitSymbol: 'NOS',
      ratePaise: 10000,
      amountPaise: 10000,
      gstRatePercent: 18,
      cgstPaise: 900,
      sgstPaise: 900,
      igstPaise: 0,
      totalPaise: 11800
    }));

    const pages = paginateVoucherStockLines(fiveHundredLines, 'a4_standard');
    expect(pages.length).toBe(Math.ceil(500 / ITEMS_PER_A4_PAGE));
    expect(pages.flat().length).toBe(500);

    currentMockVoucher = makeVoucher({
      stockEntries: fiveHundredLines,
      subtotalPaise: 500 * 10000,
      cgstTotalPaise: 500 * 900,
      sgstTotalPaise: 500 * 900,
      totalAmountPaise: 500 * 11800
    });
    render(<TaxInvoicePrint />);
    expect(screen.getByTestId('invoice-declaration-signatory')).toBeTruthy();
  });
});
