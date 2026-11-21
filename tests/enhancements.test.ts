/**
 * LekhaPro: Enhancements & Backlog Feature Tests
 * Multi-lingual Invoices, WhatsApp Sharing, Barcode Scanners, BRS Auto-Matching & Cloud Mirror
 * Rule: Strictly < 300 lines.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { getInvoiceTranslation } from '../src/utils/regionalInvoiceTranslations';
import { generateWhatsAppInvoiceUrl, generateSmsInvoiceText } from '../src/utils/voucherShareHelper';
import {
  HardwareScannerDetector,
  matchItemByBarcode,
  formatStockLabelText,
} from '../src/utils/barcodeScannerHandler';
import {
  parseBankStatementCsv,
  autoMatchBrsLines,
  calculateBrsSummary,
} from '../src/utils/bankStatementMatcher';
import {
  mirrorBackupToFolder,
  validateSyncFolder,
} from '../src/utils/cloudSyncHelper';

describe('Enhancements: Regional Translations & Invoice Sharing', () => {
  it('translates invoice headers across all 5 supported Indian languages', () => {
    const en = getInvoiceTranslation('en');
    expect(en.taxInvoice).toBe('TAX INVOICE');
    expect(en.grandTotal).toBe('Grand Total');

    const hi = getInvoiceTranslation('hi');
    expect(hi.taxInvoice).toContain('कर बीजक');
    expect(hi.grandTotal).toContain('कुल योग');

    const gu = getInvoiceTranslation('gu');
    expect(gu.grandTotal).toContain('કુલ રકમ');

    const mr = getInvoiceTranslation('mr');
    expect(mr.grandTotal).toContain('एकूण देय रक्कम');

    const ta = getInvoiceTranslation('ta');
    expect(ta.taxInvoice).toContain('வரி விலைப்பட்டியல்');
    expect(ta.grandTotal).toContain('மொத்த தொகை');

    const fallback = getInvoiceTranslation('unknown' as any);
    expect(fallback.taxInvoice).toBe('TAX INVOICE');
  });

  it('generates valid WhatsApp share link with formatted Rupee amount and phone cleaning', () => {
    const link = generateWhatsAppInvoiceUrl({
      phone: '98765 43210',
      customerName: 'Ramesh Patel',
      invoiceNo: 'INV-2026-001',
      invoiceDate: '2026-05-15',
      totalAmountPaise: 1180000, // ₹11,800
      companyName: 'Apex Infotech',
      pdfUrl: 'https://lekhapro.local/vouchers/INV-2026-001.pdf',
    });

    expect(link).toContain('https://wa.me/919876543210?text=');
    expect(link).toContain('Ramesh%20Patel');
    expect(link).toContain('INV-2026-001');
    expect(decodeURIComponent(link)).toContain('₹11,800');
    expect(decodeURIComponent(link)).toContain('Apex Infotech');
  });

  it('generates clean SMS notification text', () => {
    const sms = generateSmsInvoiceText({
      customerName: 'Suresh Kumar',
      invoiceNo: 'INV-555',
      totalAmountPaise: 250000, // ₹2,500
      companyName: 'Lekha Enterprises',
    });

    expect(sms).toContain('Suresh Kumar');
    expect(sms).toContain('INV-555');
    expect(sms).toContain('₹2,500');
    expect(sms).toContain('Lekha Enterprises');
  });
});

describe('Enhancements: Barcode Scanner & Hardware Input', () => {
  it('detects high-speed barcode scanner typing and emits scan event', () => {
    let scannedValue = '';
    const detector = new HardwareScannerDetector((val) => {
      scannedValue = val;
    }, 60);

    const barcode = '8901234567890';
    let now = 1000;
    for (const char of barcode) {
      detector.handleKeyPress(char, now);
      now += 20; // 20ms between keys (super fast, scanner speed)
    }
    detector.handleKeyPress('Enter', now + 20);

    expect(scannedValue).toBe('8901234567890');
  });

  it('matches scannable item by barcode, ID, and HSN', () => {
    const stockItems = [
      { id: 'SKU001', name: 'Almond 500g', barcode: '890111222', hsnCode: '0802' },
      { id: 'SKU002', name: 'Cashew 500g', barcode: '890333444', hsnCode: '0801' },
    ];

    const matchByBarcode = matchItemByBarcode(stockItems, '890111222');
    expect(matchByBarcode).not.toBeNull();
    expect(matchByBarcode?.item.name).toBe('Almond 500g');
    expect(matchByBarcode?.matchType).toBe('barcode');

    const matchById = matchItemByBarcode(stockItems, 'SKU002');
    expect(matchById?.item.name).toBe('Cashew 500g');
    expect(matchById?.matchType).toBe('id');

    const matchByHsn = matchItemByBarcode(stockItems, '0802');
    expect(matchByHsn?.item.id).toBe('SKU001');

    const noMatch = matchItemByBarcode(stockItems, '9999999');
    expect(noMatch).toBeNull();
  });

  it('formats label text for thermal barcode printing', () => {
    const label = formatStockLabelText({
      companyName: 'Apex Traders',
      itemName: 'Almond 500g',
      barcode: '890111222',
      mrpPaise: 45000,
      formattedMrp: '₹450.00',
    });
    expect(label).toContain('APEX TRADERS');
    expect(label).toContain('Almond 500g');
    expect(label).toContain('MRP: ₹450.00');
    expect(label).toContain('[BARCODE: 890111222]');
  });
});

describe('Enhancements: Bank Reconciliation (BRS) Auto-Matcher', () => {
  it('parses CSV bank statements correctly with integer paise', () => {
    const csvData = [
      'Date,Description,Ref No,Debit,Credit',
      '2026-06-01,NEFT to Supplier XYZ,CHQ1001,15000.00,0.00',
      '2026-06-02,Customer Deposit ABC,UTR9988,0.00,25000.50',
    ].join('\n');

    const lines = parseBankStatementCsv(csvData);
    expect(lines).toHaveLength(2);
    expect(lines[0].withdrawalPaise).toBe(1500000); // ₹15,000
    expect(lines[0].refNo).toBe('CHQ1001');
    expect(lines[1].depositPaise).toBe(2500050); // ₹25,000.50
    expect(lines[1].refNo).toBe('UTR9988');
  });

  it('auto-matches statement lines against book vouchers with confidence scores', () => {
    const stmtLines = [
      {
        id: 's1',
        date: '2026-06-01',
        description: 'CHQ 500123 Presented',
        refNo: '500123',
        withdrawalPaise: 500000, // ₹5,000
        depositPaise: 0,
      },
    ];

    const bookVouchers = [
      {
        voucherId: 'v1',
        voucherNumber: 'PAY-001',
        date: '2026-05-31',
        narration: 'Paid vendor by cheque 500123',
        chequeRef: '500123',
        debitPaise: 0,
        creditPaise: 500000, // Payment in books = Credit
      },
    ];

    const matches = autoMatchBrsLines(stmtLines, bookVouchers);
    expect(matches).toHaveLength(1);
    expect(matches[0].voucherId).toBe('v1');
    expect(matches[0].confidencePercent).toBeGreaterThanOrEqual(95);
    expect(matches[0].matchReason).toContain('Exact amount and reference matched');
  });

  it('calculates BRS summary balancing books and bank statements', () => {
    // Balance as per books: ₹1,00,000
    // Unpresented cheques (payments in books not in bank): ₹20,000
    // Uncredited deposits (receipts in books not in bank): ₹10,000
    // Balance as per bank should be: 100000 + 20000 - 10000 = 110000
    const unreconciled = [
      {
        voucherId: 'v1',
        voucherNumber: 'PAY-1',
        date: '2026-06-01',
        narration: 'Payment',
        debitPaise: 0,
        creditPaise: 2000000, // ₹20,000 unpresented cheque
      },
      {
        voucherId: 'v2',
        voucherNumber: 'REC-1',
        date: '2026-06-02',
        narration: 'Receipt',
        debitPaise: 1000000, // ₹10,000 uncredited deposit
        creditPaise: 0,
      },
    ];

    const summary = calculateBrsSummary(10000000, unreconciled);
    expect(summary.balanceAsPerBooksPaise).toBe(10000000); // ₹1,00,000
    expect(summary.unpresentedChequesPaise).toBe(2000000); // ₹20,000
    expect(summary.uncreditedReceiptsPaise).toBe(1000000); // ₹10,000
    expect(summary.balanceAsPerBankPaise).toBe(11000000); // ₹1,10,000
  });
});

describe('Enhancements: Cloud & USB Backup Mirroring', () => {
  it('validates destination directory and mirrors backup file safely', () => {
    const testDir = path.join(__dirname, 'temp_cloud_sync_test');
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }

    const testBackupFile = path.join(testDir, 'test_sample.lekhabak');
    fs.writeFileSync(testBackupFile, 'LEKHA_BACKUP_DUMMY_BINARY_DATA');

    const mirrorTargetDir = path.join(testDir, 'cloud_mirror_folder');
    const folderValidation = validateSyncFolder(testDir);
    expect(folderValidation.valid).toBe(true);

    const result = mirrorBackupToFolder(testBackupFile, {
      targetFolder: mirrorTargetDir,
      enabled: true,
      maxBackupsToKeep: 5,
    });

    expect(result.success).toBe(true);
    expect(result.copiedPath).toBeDefined();
    expect(fs.existsSync(result.copiedPath!)).toBe(true);

    // Clean up
    fs.rmSync(testDir, { recursive: true, force: true });
  });
});
