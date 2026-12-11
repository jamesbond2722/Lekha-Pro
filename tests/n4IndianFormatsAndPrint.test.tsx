// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { formatPaise, numberToIndianWords } from '../src/utils/formatters';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { ThermalReceiptPrint } from '../src/components/print/ThermalReceiptPrint';
import { OpeningBalanceBanner } from '../src/components/masters/OpeningBalanceBanner';

const mockSetPrintVoucher = vi.fn();
let mockPrintMode: 'taxInvoice' | 'thermal' = 'taxInvoice';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    printMode: mockPrintMode,
    setPrintVoucher: mockSetPrintVoucher,
    activeCompany: {
      name: 'Bharat Enterprises',
      state: 'Maharashtra',
      stateCode: '27'
    },
    pluginSettings: {
      whatsappShare: false,
      thermalPaperWidth: '80mm'
    },
    printVoucher: {
      id: 'vch_1',
      voucherNumber: 'INV/26-27/0001',
      voucherType: 'Sales',
      date: '2026-06-05',
      partyName: 'Sharma Store',
      subtotalPaise: 25000,
      cgstTotalPaise: 2250,
      sgstTotalPaise: 2250,
      igstTotalPaise: 0,
      totalAmountPaise: 29500,
      isInterState: false,
      entries: [],
      stockEntries: [
        {
          itemName: 'Basmati Rice',
          hsnCode: '1006',
          qty: 2.5,
          qtyMilli: 2500,
          unitSymbol: 'KGS',
          ratePaise: 10000,
          amountPaise: 25000,
          gstRatePercent: 18,
          totalPaise: 29500
        }
      ]
    }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase N4: Indian number formatting and amount in words', () => {
  it('formats paise with Indian lakh/crore comma grouping and signs', () => {
    expect(formatPaise(123456789)).toBe('₹12,34,567.89');
    expect(formatPaise(-10500000)).toBe('-₹1,05,000.00');
    expect(formatPaise(0)).toBe('₹0.00');
  });

  it('converts zero, sub-rupee paise, lakhs, and negative amounts cleanly to words', () => {
    expect(numberToIndianWords(0)).toBe('Rupees Zero Only');
    expect(numberToIndianWords(50)).toBe('Rupees Zero and Fifty Paise Only');
    expect(numberToIndianWords(123456789)).toBe(
      'Rupees Twelve Lakh Thirty Four Thousand Five Hundred Sixty Seven and Eighty Nine Paise Only'
    );
    expect(numberToIndianWords(-50000)).toBe('Minus Rupees Five Hundred Only');
  });
});

describe('Phase N4: Print previews and opening balance check', () => {
  it('TaxInvoicePrint renders Indian words, exact qty, no fake bank details, and closes on Esc', () => {
    mockPrintMode = 'taxInvoice';
    render(<TaxInvoicePrint />);

    expect(screen.getByText('Rupees Two Hundred Ninety Five Only')).toBeTruthy();
    expect(screen.getByText('2.5 KGS')).toBeTruthy();
    expect(screen.queryByText('HDFC Bank Ltd')).toBeNull();
    expect(screen.getByText(/Bank details not configured/i)).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(mockSetPrintVoucher).toHaveBeenCalledWith(null);
  });

  it('ThermalReceiptPrint renders amount in words, exact qty, and closes on Esc', () => {
    mockPrintMode = 'thermal';
    render(<ThermalReceiptPrint />);

    expect(screen.getByText('Rupees Two Hundred Ninety Five Only')).toBeTruthy();
    expect(screen.getByText(/2\.5 KGS x 100\.00/)).toBeTruthy();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(mockSetPrintVoucher).toHaveBeenCalledWith(null);
  });

  it('OpeningBalanceBanner confirms when Dr=Cr and flags the exact mismatch when unbalanced', () => {
    const balanced = render(
      <OpeningBalanceBanner
        ledgers={[
          { id: '1', openingBalancePaise: 50000, openingBalanceType: 'Dr' } as any,
          { id: '2', openingBalancePaise: 50000, openingBalanceType: 'Cr' } as any
        ]}
      />
    );
    expect(balanced.getByText(/Opening balances tally/i)).toBeTruthy();
    cleanup();

    const unbalanced = render(
      <OpeningBalanceBanner
        ledgers={[
          { id: '1', openingBalancePaise: 125000, openingBalanceType: 'Dr' } as any,
          { id: '2', openingBalancePaise: 50000, openingBalanceType: 'Cr' } as any
        ]}
      />
    );
    expect(unbalanced.getByText(/Opening balance difference: ₹750\.00 excess Dr/i)).toBeTruthy();
  });
});
