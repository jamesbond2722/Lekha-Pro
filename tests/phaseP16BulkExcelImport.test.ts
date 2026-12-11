/**
 * LekhaPro: Phase P16 — Bulk Excel Voucher Template & Dry-Run Validator Tests
 */

import { describe, it, expect } from 'vitest';
import { buildBulkVoucherTemplateBytes } from '../src/shared/bulkVoucherTemplate';
import {
  parseMultiLineJournalRows,
  parseSimpleVoucherRows,
  summarizeBulkValidation
} from '../src/shared/bulkVoucherParser';

const LEDGERS = [
  { id: 'l_sharma', name: 'Sharma Enterprises' },
  { id: 'l_sales', name: 'Sales Accounts' },
  { id: 'l_cgst', name: 'Output CGST' },
  { id: 'l_sgst', name: 'Output SGST' },
  { id: 'l_rent', name: 'Office Rent' },
  { id: 'l_cash', name: 'Cash' }
];

describe('Phase P16: Bulk Excel Voucher Importer', () => {
  it('generates a valid PKZIP .xlsx 2-sheet template workbook', () => {
    const bytes = buildBulkVoucherTemplateBytes();
    expect(bytes.length).toBeGreaterThan(500);
    // PKZIP signature "PK"
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it('parses Simple_Vouchers with GST split into balanced integer paise entries', () => {
    const vouchers = parseSimpleVoucherRows(
      [
        {
          Date: '10-04-2026',
          VoucherType: 'Sales',
          VoucherNo: 'S-1',
          PartyLedger: 'Sharma Enterprises',
          CounterLedger: 'Sales Accounts',
          Amount: '10000',
          GstRate: '18',
          Narration: 'Bulk sale'
        }
      ],
      LEDGERS
    );
    expect(vouchers.length).toBe(1);
    expect(vouchers[0].errors).toEqual([]);
    expect(vouchers[0].date).toBe('2026-04-10');
    expect(vouchers[0].totalPaise).toBe(1180000);
  });

  it('catches unbalanced MultiLine_Journal groups, missing ledgers, and locked dates', () => {
    const vouchers = parseMultiLineJournalRows(
      [
        { GroupKey: 'G1', Date: '2026-03-15', VoucherType: 'Journal', LedgerName: 'Office Rent', Side: 'Dr', Amount: '5000' },
        { GroupKey: 'G1', Date: '2026-03-15', VoucherType: 'Journal', LedgerName: 'Unknown Ledger', Side: 'Cr', Amount: '4000' }
      ],
      LEDGERS,
      '2026-03-31'
    );
    const summary = summarizeBulkValidation(vouchers);
    expect(summary.validCount).toBe(0);
    expect(summary.errorCount).toBe(1);
    expect(summary.missingLedgers).toEqual(['Unknown Ledger']);
    expect(vouchers[0].errors.some((e) => /Unbalanced/i.test(e))).toBe(true);
    expect(vouchers[0].errors.some((e) => /locked period/i.test(e))).toBe(true);
  });
});
