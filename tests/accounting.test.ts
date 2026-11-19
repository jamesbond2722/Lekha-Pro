import { describe, it, expect } from 'vitest';
import { validateDoubleEntry, calculateGst } from '../src/services/accounting';
import { VoucherEntry } from '../src/types';

describe('Accounting Engine Core Tests', () => {
  describe('validateDoubleEntry', () => {
    it('passes when total debits strictly equal total credits', () => {
      const entries: VoucherEntry[] = [
        {
          id: '1',
          ledgerId: 'led_cash',
          ledgerName: 'Cash',
          type: 'Dr',
          amountPaise: 500000 // ₹5,000.00
        },
        {
          id: '2',
          ledgerId: 'led_sales',
          ledgerName: 'Sales',
          type: 'Cr',
          amountPaise: 500000 // ₹5,000.00
        }
      ];

      const result = validateDoubleEntry(entries);
      expect(result.isBalanced).toBe(true);
      expect(result.diffPaise).toBe(0);
      expect(result.totalDrPaise).toBe(500000);
      expect(result.totalCrPaise).toBe(500000);
    });

    it('fails when entry is unbalanced by even 1 paisa', () => {
      const entries: VoucherEntry[] = [
        {
          id: '1',
          ledgerId: 'led_cash',
          ledgerName: 'Cash',
          type: 'Dr',
          amountPaise: 500001 // ₹5,000.01 (1 paisa higher)
        },
        {
          id: '2',
          ledgerId: 'led_sales',
          ledgerName: 'Sales',
          type: 'Cr',
          amountPaise: 500000 // ₹5,000.00
        }
      ];

      const result = validateDoubleEntry(entries);
      expect(result.isBalanced).toBe(false);
      expect(result.diffPaise).toBe(1);
    });

    it('fails when total debit is zero', () => {
      const entries: VoucherEntry[] = [
        {
          id: '1',
          ledgerId: 'led_cash',
          ledgerName: 'Cash',
          type: 'Dr',
          amountPaise: 0
        },
        {
          id: '2',
          ledgerId: 'led_sales',
          ledgerName: 'Sales',
          type: 'Cr',
          amountPaise: 0
        }
      ];

      const result = validateDoubleEntry(entries);
      expect(result.isBalanced).toBe(false);
    });
  });

  describe('calculateGst', () => {
    it('calculates intra-state 18% GST correctly (CGST 9% + SGST 9%)', () => {
      // 10,000 Rupees = 1,000,000 Paise
      const taxablePaise = 1000000;
      const gstRatePercent = 18;
      const isInterState = false;

      const gst = calculateGst(taxablePaise, gstRatePercent, isInterState);

      // Expected CGST: 9% of 10,000 = 900 Rupees = 90,000 Paise
      expect(gst.cgstPaise).toBe(90000);
      // Expected SGST: 9% of 10,000 = 900 Rupees = 90,000 Paise
      expect(gst.sgstPaise).toBe(90000);
      // Expected IGST: 0 Paise
      expect(gst.igstPaise).toBe(0);
      // Expected Total Tax: 1,800 Rupees = 180,000 Paise
      expect(gst.totalTaxPaise).toBe(180000);
      // Expected Grand Total: 11,800 Rupees = 1,180,000 Paise
      expect(gst.grandTotalPaise).toBe(1180000);
    });

    it('calculates inter-state 18% GST correctly (IGST 18%)', () => {
      // 10,000 Rupees = 1,000,000 Paise
      const taxablePaise = 1000000;
      const gstRatePercent = 18;
      const isInterState = true;

      const gst = calculateGst(taxablePaise, gstRatePercent, isInterState);

      // Expected CGST & SGST: 0
      expect(gst.cgstPaise).toBe(0);
      expect(gst.sgstPaise).toBe(0);
      // Expected IGST: 18% of 10,000 = 1,800 Rupees = 180,000 Paise
      expect(gst.igstPaise).toBe(180000);
      // Expected Total Tax: 1,800 Rupees = 180,000 Paise
      expect(gst.totalTaxPaise).toBe(180000);
      // Expected Grand Total: 11,800 Rupees = 1,180,000 Paise
      expect(gst.grandTotalPaise).toBe(1180000);
    });
  });
});
