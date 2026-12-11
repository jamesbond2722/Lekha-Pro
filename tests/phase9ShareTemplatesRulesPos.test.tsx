// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  buildDynamicUpiUri,
  generateEmailInvoiceUrl,
  generateWhatsAppInvoiceUrl
} from '../src/utils/voucherShareHelper';
import {
  buildPaymentReminderText,
  openPaymentReminderEmail,
  openPaymentReminderWhatsApp
} from '../src/utils/ledgerReminderHelper';
import { PrintConfigPanel } from '../src/components/print/PrintConfigPanel';
import { getPresetOptions } from '../src/components/print/invoiceOutputConfig';
import { DEFAULT_PLUGIN_SETTINGS } from '../src/config/defaults';
import {
  categorizeStatementLines,
  parseBankStatementWithPreset,
  parseRupeeStringToPaise,
  type BankCategorizationRule
} from '../src/utils/bankStatementPresets';
import { PosBarcodeBar } from '../src/components/vouchers/PosBarcodeBar';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Phase 9 UI: Share, Dynamic UPI QR, Templates, Bank Presets & POS Barcode', () => {
  it('builds exact integer-paise UPI QR links, WhatsApp 91 links, and Email mailto shares', () => {
    const upi = buildDynamicUpiUri({
      upiId: 'sharma@okaxis',
      payeeName: 'Sharma Traders',
      amountPaise: 125050,
      invoiceNo: 'INV-42'
    });
    expect(upi).toBe(
      'upi://pay?pa=sharma%40okaxis&pn=Sharma%20Traders&am=1250.50&cu=INR&tn=INV-42'
    );

    const waUrl = generateWhatsAppInvoiceUrl({
      phone: '98765 43210',
      customerName: 'Ramesh',
      invoiceNo: 'INV-42',
      invoiceDate: '10-05-2026',
      totalAmountPaise: 125050,
      companyName: 'Sharma Traders',
      upiUri: upi || undefined
    });
    expect(waUrl.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(decodeURIComponent(waUrl)).toContain('upi://pay');

    const mailUrl = generateEmailInvoiceUrl({
      email: 'ramesh@example.com',
      customerName: 'Ramesh',
      invoiceNo: 'INV-42',
      invoiceDate: '10-05-2026',
      totalAmountPaise: 125050,
      companyName: 'Sharma Traders',
      upiUri: upi || undefined
    });
    expect(mailUrl.startsWith('mailto:ramesh%40example.com?')).toBe(true);
    expect(decodeURIComponent(mailUrl)).toContain('Invoice INV-42');

    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const reminder = buildPaymentReminderText({
      partyName: 'Ramesh',
      amountDuePaise: 50000,
      asOnDate: '2026-05-10'
    });
    openPaymentReminderWhatsApp(reminder, '9876543210');
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringMatching(/^https:\/\/wa\.me\/919876543210\?text=/),
      '_blank',
      'noopener,noreferrer'
    );
    openPaymentReminderEmail({
      email: 'ramesh@example.com',
      partyName: 'Ramesh',
      companyName: 'Sharma Traders',
      text: reminder
    });
    expect(openSpy).toHaveBeenCalledWith(
      expect.stringMatching(/^mailto:ramesh%40example\.com\?/),
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('switches across all 3 executive invoice templates in F12 PrintConfigPanel', () => {
    const onChange = vi.fn();
    render(
      <PrintConfigPanel
        options={getPresetOptions('standard_gst', DEFAULT_PLUGIN_SETTINGS)}
        isStockDocument={true}
        pluginSettings={DEFAULT_PLUGIN_SETTINGS}
        onChange={onChange}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'Classic GST' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Modern Executive' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Compact Retail' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Modern Executive' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ templateStyle: 'modern_executive' })
    );
  });

  it('parses HDFC/SBI/ICICI statements without float rounding & matches BESCOM narration rules', () => {
    expect(parseRupeeStringToPaise('1,23,456.78')).toBe(12345678);
    expect(parseRupeeStringToPaise('₹49.99 Cr')).toBe(4999);

    const hdfcCsv = [
      'Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.',
      '12/05/2026,UPI/BESCOM POWER BILL,UTR1001,"2,450.50",',
      '13/05/2026,NEFT CUSTOMER RECEIPT,UTR1002,,15000.00'
    ].join('\n');

    const lines = parseBankStatementWithPreset(hdfcCsv, 'HDFC');
    expect(lines).toHaveLength(2);
    expect(lines[0].date).toBe('2026-05-12');
    expect(lines[0].withdrawalPaise).toBe(245050);
    expect(lines[1].depositPaise).toBe(1500000);

    const rules: BankCategorizationRule[] = [
      {
        id: 'r1',
        pattern: 'BESCOM',
        matchType: 'contains',
        direction: 'withdrawal',
        ledgerId: 'l_elec',
        ledgerName: 'Electricity Expenses',
        voucherType: 'Payment'
      }
    ];
    const categorized = categorizeStatementLines(lines, rules);
    expect(categorized[0].matchedRule?.ledgerName).toBe('Electricity Expenses');
    expect(categorized[1].matchedRule).toBeUndefined();
  });

  it('scans barcodes, increments qty cleanly, and calculates POS Cash Memo change due in paise', () => {
    const handleAddStockItem = vi.fn();
    const handleUpdateStockEntry = vi.fn();
    const setPartyLedgerId = vi.fn();
    const setInstrumentType = vi.fn();

    const mockForm: any = {
      activeType: 'Sales',
      stockItems: [
        { id: 'st1', name: 'Basmati Rice 5kg', barcode: '89012345', alias: 'RICE5', hsnCode: '1006', standardSellingPricePaise: 55000 }
      ],
      stockEntries: [
        { id: 'se1', itemId: 'st1', itemName: 'Basmati Rice 5kg', qty: 1, qtyMilli: 1000, amountPaise: 55000, totalPaise: 55000 }
      ],
      charges: [],
      roundOffPaise: 0,
      ledgers: [{ id: 'l_cash', name: 'Cash' }],
      handleAddStockItem,
      handleUpdateStockEntry,
      setPartyLedgerId,
      setInstrumentType,
      handleSave: vi.fn()
    };

    render(<PosBarcodeBar form={mockForm} />);

    const scanInput = screen.getByTestId('pos-barcode-input') as HTMLInputElement;
    fireEvent.change(scanInput, { target: { value: '89012345' } });
    fireEvent.keyDown(scanInput, { key: 'Enter' });

    expect(handleUpdateStockEntry).toHaveBeenCalledWith(0, { qty: 2, qtyMilli: 2000 });
    expect(screen.getByTestId('pos-scan-toast').textContent).toContain('Qty: 2');

    fireEvent.click(screen.getByTestId('pos-cash-memo-toggle'));
    expect(setPartyLedgerId).toHaveBeenCalledWith('l_cash');
    expect(setInstrumentType).toHaveBeenCalledWith('Cash');

    const tendered = screen.getByLabelText('Cash Tendered') as HTMLInputElement;
    fireEvent.focus(tendered);
    fireEvent.change(tendered, { target: { value: '1000' } });
    fireEvent.blur(tendered);
    expect(screen.getByTestId('pos-change-due').textContent).toContain('450.00');
  });
});
