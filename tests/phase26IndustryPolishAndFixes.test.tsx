// @vitest-environment jsdom
import React from 'react';
import * as path from 'path';
import Database from 'better-sqlite3';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { runMigrations } from '../electron/db/migrationRunner';
import { performYearEndPreCheck } from '../electron/engine/yearEndClosing';
import { generateAgeingData } from '../electron/engine/reports/specializedGenerators';
import { buildQrMatrix, calcQrFormatBits, QrCodeSvg } from '../src/utils/qrCodeSvg';
import { parseGstr2bFile } from '../src/utils/gstr2bParser';
import { buildPaymentReminderText } from '../src/utils/ledgerReminderHelper';
import { GstHealthCheckSection } from '../src/components/gst/GstHealthCheckSection';
import { VoucherSavedPrompt } from '../src/components/vouchers/VoucherSavedPrompt';
import { TaxInvoicePrint } from '../src/components/print/TaxInvoicePrint';
import { DashboardQuickActions } from '../src/components/dashboard/DashboardQuickActions';
import { buildGoToOptions } from '../src/components/modals/goToOptions';
import { filterByReleaseScope } from '../src/components/modals/goToEntityOptions';

vi.mock('../src/context/AppContext', () => ({
  useApp: () => ({
    printVoucher: {
      id: 'v1',
      voucherType: 'Sales',
      voucherNumber: 'INV/26-27/001',
      date: '2026-04-10',
      partyName: 'ABC Traders',
      partyState: 'Maharashtra',
      partyStateCode: '27',
      isInterState: false,
      subtotalPaise: 90000,
      cgstTotalPaise: 8100,
      sgstTotalPaise: 8100,
      igstTotalPaise: 0,
      roundOffPaise: 0,
      totalAmountPaise: 106200,
      entries: [],
      stockEntries: [
        {
          id: 'se1',
          itemId: 'i1',
          itemName: 'Steel Pipe',
          hsnCode: '7304',
          qty: 10,
          qtyMilli: 10000,
          unitSymbol: 'Pcs',
          ratePaise: 10000,
          discountPercent: 10,
          amountPaise: 90000,
          gstRatePercent: 18,
          cgstPaise: 8100,
          sgstPaise: 8100,
          igstPaise: 0,
          totalPaise: 106200
        }
      ]
    },
    setPrintVoucher: vi.fn(),
    printMode: 'taxInvoice',
    activeCompany: {
      id: 'c1',
      name: 'Shohib Enterprises',
      state: 'Maharashtra',
      stateCode: '27',
      bankName: 'HDFC Bank',
      bankAccountNumber: '1234567890',
      bankIfsc: 'HDFC0000123'
    },
    pluginSettings: { whatsappShare: true, showBankOnInvoice: true }
  })
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Phase 26: Industry-grade fixes, QR invoices, GSTR-2B parser & pre-checks', () => {
  it('computes exact ISO 18004 BCH format bits and scannable UPI QR matrix & SVG', () => {
    // Classic QR specification reference value: EC=L (01) + Mask=0 (000) -> 0x77c4
    expect(calcQrFormatBits(0)).toBe(0x77c4);
    const matrix = buildQrMatrix('upi://pay?pa=merchant@hdfc&pn=Shohib&am=1062.00&cu=INR');
    expect(matrix.length).toBeGreaterThanOrEqual(25);
    expect(matrix.length).toBe(matrix[0].length);
    // Top-left finder pattern corner must always be dark
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[6][0]).toBe(true);
    expect(matrix[1][1]).toBe(false);

    render(<QrCodeSvg value="upi://pay?pa=merchant@hdfc&pn=Shohib&am=1062.00&cu=INR" />);
    expect(screen.getByRole('img', { name: 'Scan UPI QR to Pay' })).toBeTruthy();
  });

  it('detects live Suspense, Optional Draft, and Unreconciled Bank counts in performYearEndPreCheck and excludes Cash from Receivables Ageing', () => {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    try {
      runMigrations(db as any, ':memory:', path.resolve(__dirname, '../electron/migrations'));
      db.prepare(`INSERT OR IGNORE INTO voucher_types (id, name, category, numbering_method) VALUES ('vt_jv', 'Journal', 'Journal', 'Auto'), ('vt_pay', 'Payment', 'Payment', 'Auto'), ('vt_sales', 'Sales', 'Sales', 'Auto')`).run();
      db.prepare(`INSERT OR IGNORE INTO account_groups (id, name, nature, affects_gross_profit, is_default) VALUES ('g_susp', 'Suspense A/c', 'Liability', 0, 1), ('g_bank', 'Bank Accounts', 'Asset', 0, 1), ('g_cash', 'Cash-in-Hand', 'Asset', 0, 1), ('g_deb', 'Sundry Debtors', 'Asset', 0, 1)`).run();
      db.prepare(`INSERT INTO ledgers (id, name, group_id, is_bank_or_cash, opening_balance_paise, opening_balance_type) VALUES ('l_susp', 'Suspense A/c', 'g_susp', 0, 0, 'Dr'), ('l_bank', 'HDFC Bank', 'g_bank', 1, 0, 'Dr'), ('l_cash', 'Cash', 'g_cash', 1, 50000, 'Dr'), ('l_cust', 'Kiran Corp', 'g_deb', 0, 25000, 'Dr')`).run();
      // Posted voucher hitting Suspense & Bank, plus 1 Optional draft voucher
      db.prepare(`INSERT INTO vouchers (id, voucher_type_id, voucher_type, voucher_number, date, total_paise, is_optional, is_cancelled) VALUES ('v_post', 'vt_pay', 'Payment', 'PAY-1', '2024-06-10', 10000, 0, 0), ('v_opt', 'vt_jv', 'Journal', 'JV-1', '2024-06-11', 5000, 1, 0)`).run();
      db.prepare(`INSERT INTO voucher_entries (id, voucher_id, entry_index, ledger_id, type, amount_paise) VALUES ('e1', 'v_post', 0, 'l_susp', 'Dr', 10000), ('e2', 'v_post', 1, 'l_bank', 'Cr', 10000)`).run();

      const pre = performYearEndPreCheck(db as any, 'fy_2024_25');
      expect(pre.checks.find((c) => c.code === 'SUSPENSE_BALANCE')?.status).toBe('WARN');
      expect(pre.checks.find((c) => c.code === 'SUSPENSE_BALANCE')?.message).toContain('100.00');
      expect(pre.checks.find((c) => c.code === 'DRAFTS')?.count).toBe(1);
      expect(pre.checks.find((c) => c.code === 'BANK_UNRECONCILED')?.count).toBe(1);

      const ageing = generateAgeingData(db as any, 'receivables', '2024-06-30');
      expect(ageing.map((a) => a.partyName)).toEqual(['Kiran Corp']);
    } finally {
      db.close();
    }
  });

  it('parses GSTN portal GSTR-2B JSON & CSV into paise and displays real mismatch difference', () => {
    const jsonRows = parseGstr2bFile(
      JSON.stringify({
        data: {
          docdata: {
            b2b: [
              {
                ctin: '27AABCS1234F1Z5',
                trdnm: 'Supplier Co',
                inv: [{ inum: 'INV-09', dt: '15-04-2026', val: 1180, items: [{ txval: 1000, cgst: 90, sgst: 90, igst: 0 }] }]
              }
            ]
          }
        }
      })
    );
    expect(jsonRows).toHaveLength(1);
    expect(jsonRows[0].invoiceDate).toBe('2026-04-15');
    expect(jsonRows[0].taxableValuePaise).toBe(100000);
    expect(jsonRows[0].cgstPaise).toBe(9000);

    const csvRows = parseGstr2bFile('GSTIN,Supplier,Invoice No,Date,Taxable,IGST,CGST,SGST,Total\n29XYZAB1234C1Z2,South Vendor,SV-1,2026-04-12,2000,360,0,0,2360');
    expect(csvRows).toHaveLength(1);
    expect(csvRows[0].igstPaise).toBe(36000);

    render(
      <GstHealthCheckSection
        issues={[]}
        reconciliationStatus={{ matchedCount: 2, unmatchedCount: 1, differencePaise: 36000 }}
        onImport2bFile={vi.fn()}
        onRunReconcile={vi.fn()}
      />
    );
    expect(screen.getByText(/₹360\.00 Difference/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Import 2B \(JSON\/CSV\)/i })).toBeTruthy();
  });

  it('shows instant Print / POS Slip on VoucherSavedPrompt, Copy/Discount on TaxInvoicePrint, Cash preset & valid Go To', () => {
    const onPrint = vi.fn();
    render(
      <VoucherSavedPrompt
        isOpen={true}
        voucherType="Sales"
        voucherNumber="INV/26-27/001"
        savedVoucher={{ id: 'v1', voucherType: 'Sales', voucherNumber: 'INV/26-27/001' } as any}
        onPrint={onPrint}
        onNewVoucher={vi.fn()}
        onClose={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /Print \/ Share \(Alt\+P\)/i }));
    expect(onPrint).toHaveBeenCalledWith('taxInvoice');

    cleanup();
    render(<TaxInvoicePrint />);
    expect(screen.getAllByText('Original for Recipient').length).toBeGreaterThanOrEqual(2);
    fireEvent.change(screen.getByLabelText('Invoice Copy Type'), { target: { value: 'Duplicate for Transporter' } });
    expect(screen.getAllByText('Duplicate for Transporter').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Disc %')).toBeTruthy();
    expect(screen.getByText('10%')).toBeTruthy();

    cleanup();
    const openVoucherMock = vi.fn();
    render(<DashboardQuickActions openVoucherModal={openVoucherMock} cashLedgerId="led_cash" />);
    fireEvent.click(screen.getByText('Cash Sale'));
    expect(openVoucherMock).toHaveBeenCalledWith('Sales', undefined, { partyLedgerId: 'led_cash' });

    const { baseOptions } = buildGoToOptions({
      setActiveView: vi.fn(),
      openVoucherModal: vi.fn(),
      closeModal: vi.fn(),
      ledgers: [],
      stockItems: []
    });
    const enabledGoTo = filterByReleaseScope(baseOptions);
    expect(enabledGoTo.some((o) => o.id === 'rep_gst_summary')).toBe(true);

    const reminder = buildPaymentReminderText({
      company: { name: 'Shohib Enterprises', bankName: 'HDFC', bankAccountNumber: '123', bankIfsc: 'HDFC0001' } as any,
      partyName: 'Kiran Corp',
      amountDuePaise: 150000,
      asOnDate: '2026-04-30'
    });
    expect(reminder).toContain('Kiran Corp');
    expect(reminder).toContain('₹1,500.00');
  });
});
