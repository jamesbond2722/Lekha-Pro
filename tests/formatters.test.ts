import { describe, it, expect } from 'vitest';
import { parseQty, formatQty, formatPaise, rupeesToPaise } from '../src/utils/formatters';

describe('Quantity as Integer Thousandths (formatQty & parseQty)', () => {
  describe('parseQty', () => {
    it('converts 2.5 kg to 2500 milli', () => {
      expect(parseQty('2.5 kg')).toBe(2500);
      expect(parseQty('2.5')).toBe(2500);
      expect(parseQty(2.5)).toBe(2500);
    });

    it('converts 10 pcs to 10000 milli', () => {
      expect(parseQty('10 pcs')).toBe(10000);
      expect(parseQty('10')).toBe(10000);
      expect(parseQty(10)).toBe(10000);
    });

    it('converts 0.001 to 1 milli', () => {
      expect(parseQty('0.001')).toBe(1);
      expect(parseQty(0.001)).toBe(1);
    });

    it('throws error when quantity is negative', () => {
      expect(() => parseQty('-2.5')).toThrow(/Quantity cannot be negative/);
      expect(() => parseQty(-5)).toThrow(/Quantity cannot be negative/);
      expect(() => parseQty('-0.001 kg')).toThrow(/Quantity cannot be negative/);
    });

    it('handles empty or zero gracefully', () => {
      expect(parseQty('')).toBe(0);
      expect(parseQty('0')).toBe(0);
      expect(parseQty(0)).toBe(0);
    });
  });

  describe('formatQty', () => {
    it('formats 2500 milli with 2 decimal places as "2.50"', () => {
      expect(formatQty(2500, 2)).toBe('2.50');
    });

    it('formats 2500 milli with 0 decimal places as "2.5"', () => {
      expect(formatQty(2500, 0)).toBe('2.5');
    });

    it('formats 10000 milli with 0 decimal places as "10"', () => {
      expect(formatQty(10000, 0)).toBe('10');
    });

    it('formats 1 milli with 3 decimal places as "0.001"', () => {
      expect(formatQty(1, 3)).toBe('0.001');
    });

    it('handles null and undefined', () => {
      expect(formatQty(null, 0)).toBe('0');
      expect(formatQty(undefined, 2)).toBe('0.00');
    });
  });

  describe('Integer Math Verification (Paise & QtyMilli)', () => {
    it('calculates amount in integer paise without IEEE 754 drift', () => {
      // 2.5 kg at ₹100.50 per kg
      const qtyMilli = parseQty('2.5'); // 2500
      const ratePaise = rupeesToPaise('100.50'); // 10050
      const amountPaise = Math.round((qtyMilli * ratePaise) / 1000); // 25125 paise (₹251.25)

      expect(qtyMilli).toBe(2500);
      expect(ratePaise).toBe(10050);
      expect(amountPaise).toBe(25125);
      expect(formatPaise(amountPaise)).toBe('₹251.25');
    });
  });
});
