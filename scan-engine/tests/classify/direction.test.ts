// tests/classify/direction.test.ts : A12, E1, E2
import { describe, test, expect } from 'vitest';
import { detectDirection } from '../../src/classify/direction.ts';
import { makeValidGstin } from '../../src/fixtures/spec.ts';

const ours = makeValidGstin('29', 1); const sup = makeValidGstin('27', 2); const other = makeValidGstin('33', 3);
const codes = (r: { issues: { code: string }[] }): string[] => r.issues.map((i) => i.code);

describe('direction', () => {
  test('E1 our GSTIN is the buyer: purchase, no warning', () => { const r = detectDirection({ supplier: sup, buyer: ours }, { gstin: ours }); expect(r.direction).toBe('purchase'); expect(r.issues).toHaveLength(0); });
  test('A12 our GSTIN is the supplier: sale and a warning', () => { const r = detectDirection({ supplier: ours, buyer: sup }, { gstin: ours }); expect(r.direction).toBe('sale'); expect(codes(r)).toContain('SALE_INVOICE_UPLOADED'); });
  test('E2 buyer is another GSTIN: purchase flagged BUYER_NOT_US', () => { const r = detectDirection({ supplier: sup, buyer: other }, { gstin: ours }); expect(r.direction).toBe('purchase'); expect(codes(r)).toContain('BUYER_NOT_US'); });
  test('our GSTIN nowhere on the bill: BUYER_NOT_US', () => { const r = detectDirection({ supplier: sup, buyer: null, all: [sup] }, { gstin: ours }); expect(codes(r)).toContain('BUYER_NOT_US'); });
  test('our GSTIN printed without a label, one other GSTIN: purchase', () => { expect(detectDirection({ supplier: null, buyer: null, all: [other, ours] }, { gstin: ours }).direction).toBe('purchase'); });
  test('both parties are us: unknown, SELF_INVOICE', () => { const r = detectDirection({ supplier: ours, buyer: ours }, { gstin: ours }); expect(r.direction).toBe('unknown'); expect(codes(r)).toContain('SELF_INVOICE'); });
  test('lower case and spaces in GSTINs are ignored', () => { const spaced = ours.slice(0, 4) + ' ' + ours.slice(4).toLowerCase(); expect(detectDirection({ supplier: sup, buyer: spaced }, { gstin: ours }).direction).toBe('purchase'); });
  test('same PAN different state: purchase with an info issue', () => {
    const branch = makeValidGstin('27', 1).slice(0, 2) + ours.slice(2, 12) + '1Z5';
    const r = detectDirection({ supplier: branch, buyer: ours }, { gstin: ours }); expect(r.direction).toBe('purchase'); expect(codes(r)).toContain('SAME_PAN_BRANCH');
  });
  test('no GSTIN anywhere: unknown, info only (thermal receipt)', () => { const r = detectDirection({}, { gstin: ours }); expect(r.direction).toBe('unknown'); expect(r.issues.every((i) => i.severity !== 'block')).toBe(true); });
  test('company without GSTIN: names decide; "Pvt Ltd" and "Private Limited" match', () => {
    expect(detectDirection({ supplierName: 'Asha Traders Pvt Ltd' }, { name: 'ASHA TRADERS PRIVATE LIMITED' }).direction).toBe('sale');
    expect(detectDirection({ buyerName: 'M/s Asha Traders Pvt. Ltd.' }, { name: 'Asha Traders Private Limited' }).direction).toBe('purchase');
    expect(detectDirection({ supplier: sup }, {}).direction).toBe('purchase');
  });
  test('empty strings never match', () => { expect(detectDirection({ supplier: '', buyer: '' }, { gstin: '' }).direction).toBe('unknown'); });
});
