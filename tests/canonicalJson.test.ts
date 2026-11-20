import { describe, it, expect } from 'vitest';
import {
  canonicalJson,
  normalizeCanonicalValue,
  computeJsonDiff
} from '../electron/engine/audit/canonicalJson';

describe('Task 6.1: Canonical Serializer and Diff Engine', () => {
  it('serializes objects deterministically regardless of key insertion order', () => {
    const objA = { z: 100, a: 'Hello', m: { b: 2, a: 1 } };
    const objB = { a: 'Hello', m: { a: 1, b: 2 }, z: 100 };

    expect(canonicalJson(objA)).toBe(canonicalJson(objB));
    expect(canonicalJson(objA)).toBe('{"a":"Hello","m":{"a":1,"b":2},"z":100}');
  });

  it('treats null, empty string, and undefined identically (normalized to null)', () => {
    const objWithEmpty = { narration: '', reference: null, party: 'Sharma Traders' };
    const objWithNull = { narration: null, reference: '', party: 'Sharma Traders' };

    expect(canonicalJson(objWithEmpty)).toBe(canonicalJson(objWithNull));
    expect(canonicalJson(objWithEmpty)).toBe('{"narration":null,"party":"Sharma Traders","reference":null}');
  });

  it('preserves integer paise and integer milli exactly', () => {
    const voucher = {
      id: 'v_101',
      total_paise: 125050, // Rs 1,250.50
      cgst_paise: 11250,
      qty_milli: 2500 // 2.5 units
    };

    const serialized = canonicalJson(voucher);
    const parsed = JSON.parse(serialized);

    expect(parsed.total_paise).toBe(125050);
    expect(parsed.qty_milli).toBe(2500);
    expect(typeof parsed.total_paise).toBe('number');
  });

  it('saving an unchanged voucher produces zero diff (returns null)', () => {
    const voucher = {
      id: 'v_101',
      voucher_type: 'Sales',
      voucher_number: 'INV-001',
      date: '2026-11-20',
      party_ledger_id: 'led_1',
      narration: '',
      total_paise: 500000,
      entries: [
        { id: 've_1', entry_index: 0, ledger_id: 'led_debtor', type: 'Dr', amount_paise: 500000 },
        { id: 've_2', entry_index: 1, ledger_id: 'led_sales', type: 'Cr', amount_paise: 500000 }
      ]
    };

    // Deep clone
    const cloned = JSON.parse(JSON.stringify(voucher));
    cloned.narration = null; // empty string vs null normalization test

    const diff = computeJsonDiff(voucher, cloned);
    expect(diff).toBeNull();
  });

  it('accurately pinpoints changed fields on an altered voucher', () => {
    const prevVoucher = {
      id: 'v_101',
      voucher_type: 'Sales',
      total_paise: 500000,
      narration: 'Initial order'
    };

    const currVoucher = {
      id: 'v_101',
      voucher_type: 'Sales',
      total_paise: 650000, // Altered
      narration: 'Revised order with extra item' // Altered
    };

    const diff = computeJsonDiff(prevVoucher, currVoucher);
    expect(diff).not.toBeNull();
    expect(diff).toEqual({
      total_paise: { before: 500000, after: 650000 },
      narration: { before: 'Initial order', after: 'Revised order with extra item' }
    });
  });

  it('accurately identifies line item changes by stable line ID', () => {
    const prevVoucher = {
      id: 'v_202',
      entries: [
        { id: 'line_1', ledger_id: 'led_cash', type: 'Dr', amount_paise: 10000 },
        { id: 'line_2', ledger_id: 'led_sales', type: 'Cr', amount_paise: 10000 }
      ]
    };

    const currVoucher = {
      id: 'v_202',
      entries: [
        { id: 'line_1', ledger_id: 'led_cash', type: 'Dr', amount_paise: 15000 }, // Altered line 1
        { id: 'line_2', ledger_id: 'led_sales', type: 'Cr', amount_paise: 15000 }  // Altered line 2
      ]
    };

    const diff = computeJsonDiff(prevVoucher, currVoucher);
    expect(diff).not.toBeNull();
    expect(diff!['entries[line_1].amount_paise']).toEqual({ before: 10000, after: 15000 });
    expect(diff!['entries[line_2].amount_paise']).toEqual({ before: 10000, after: 15000 });
  });

  it('normalizes stable line ID array ordering to prevent false diffs from reordered lines', () => {
    const voucherA = {
      entries: [
        { id: 'line_b', amount_paise: 200 },
        { id: 'line_a', amount_paise: 100 }
      ]
    };

    const voucherB = {
      entries: [
        { id: 'line_a', amount_paise: 100 },
        { id: 'line_b', amount_paise: 200 }
      ]
    };

    expect(canonicalJson(voucherA)).toBe(canonicalJson(voucherB));
    expect(computeJsonDiff(voucherA, voucherB)).toBeNull();
  });
});
