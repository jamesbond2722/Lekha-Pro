import { describe, test, expect } from 'vitest';
import { computeBill, divHalfUp, makeValidGstin } from '../../src/fixtures/spec.ts';
import type { BillSpec, SpecLine, SpecParty } from '../../src/fixtures/spec.ts';
import { gstinCheckChar } from '../../src/gst/gstin.ts';
import { Rng } from '../../src/fixtures/random.ts';

const party = (name: string): SpecParty => ({ name, gstin: null, pan: null, stateCode: '29', stateName: 'Karnataka', address: ['x'] });
function spec(lines: SpecLine[], over: Partial<BillSpec> = {}): BillSpec {
  return {
    kind: 'tax_invoice', supplier: party('S'), buyer: party('B'), invoiceNo: '1', invoiceDate: '2026-11-05',
    placeOfSupplyStateCode: '29', placeOfSupplyState: 'Karnataka', reverseCharge: false, taxMode: 'intra', priceIncludesTax: false,
    roundOff: false, lines, charges: [], ...over,
  };
}
const L = (o: Partial<SpecLine> = {}): SpecLine => ({ description: 'Item', hsn: '1234', qtyMilli: 2000, unit: 'NOS', ratePaise: 10000, gstRateBp: 1800, ...o });

describe('divHalfUp', () => {
  test('rounds half away from zero', () => {
    expect(divHalfUp(5, 10)).toBe(1); expect(divHalfUp(4, 10)).toBe(0); expect(divHalfUp(-5, 10)).toBe(-1); expect(divHalfUp(-4, 10)).toBe(0);
    expect(divHalfUp(0, 7)).toBe(0); expect(divHalfUp(15, 10)).toBe(2); expect(divHalfUp(14, 10)).toBe(1);
  });
  test('refuses bad arguments', () => { expect(() => divHalfUp(1, 0)).toThrow(); expect(() => divHalfUp(1.5, 2)).toThrow(); expect(() => divHalfUp(1, -2)).toThrow(); });
});

describe('computeBill: hand-worked examples', () => {
  test('B1 intra: 2 x Rs 100 at 18% -> CGST 18.00, SGST 18.00, line 236.00', () => {
    const t = computeBill(spec([L()]));
    const l = t.lines[0]!;
    expect([l.taxableValuePaise, l.cgstPaise, l.sgstPaise, l.igstPaise, l.amountPaise]).toEqual([20000, 1800, 1800, 0, 23600]);
    expect(t.totals.grandTotal).toBe(23600);
  });
  test('B2 inter: same line gives IGST 36.00 only', () => {
    const t = computeBill(spec([L()], { taxMode: 'inter' }));
    const l = t.lines[0]!;
    expect([l.cgstPaise, l.sgstPaise, l.igstPaise, l.amountPaise]).toEqual([0, 0, 3600, 23600]);
  });
  test('B12 discount before tax: 10% off reduces the taxable value', () => {
    const l = computeBill(spec([L({ discountBp: 1000 })])).lines[0]!;
    expect([l.discountPaise, l.taxableValuePaise, l.cgstPaise, l.amountPaise]).toEqual([2000, 18000, 1620, 21240]);
  });
  test('B15 tax included (inter): rate 118.00 holds 18% tax', () => {
    const l = computeBill(spec([L({ qtyMilli: 1000, ratePaise: 11800 })], { taxMode: 'inter', priceIncludesTax: true })).lines[0]!;
    expect([l.taxableValuePaise, l.igstPaise, l.amountPaise]).toEqual([10000, 1800, 11800]);
  });
  test('B15 tax included (intra): halves are equal, odd paisa stays in taxable value', () => {
    const l = computeBill(spec([L({ qtyMilli: 1000, ratePaise: 10001 })], { priceIncludesTax: true })).lines[0]!;
    expect(l.cgstPaise).toBe(l.sgstPaise);
    expect(l.taxableValuePaise + l.cgstPaise + l.sgstPaise).toBe(10001);
  });
  test('B5 zero-rate line has zero tax', () => {
    const l = computeBill(spec([L({ gstRateBp: 0 })])).lines[0]!;
    expect([l.cgstPaise, l.sgstPaise, l.amountPaise]).toEqual([0, 0, 20000]);
  });
  test('bill of supply (mode none): no tax anywhere, rate forced to 0', () => {
    const t = computeBill(spec([L()], { taxMode: 'none', kind: 'bill_of_supply' }));
    expect(t.lines[0]!.gstRateBp).toBe(0); expect(t.totals.cgst + t.totals.sgst + t.totals.igst).toBe(0); expect(t.totals.grandTotal).toBe(20000);
    expect(t.hsnSummary.length).toBe(1);
  });
  test('C5 fractional quantity 2.250 x Rs 55.50 uses integer maths', () => {
    // 2250 x 5550 / 1000 = 12487.5 -> half up 12488
    expect(computeBill(spec([L({ qtyMilli: 2250, ratePaise: 5550, gstRateBp: 0 })])).lines[0]!.taxableValuePaise).toBe(12488);
  });
  test('C8 free goods keep zero value; C9 negative line keeps its sign', () => {
    const t = computeBill(spec([L({ ratePaise: 0 }), L({ qtyMilli: -1000 })]));
    expect(t.lines[0]!.amountPaise).toBe(0); expect(t.lines[1]!.taxableValuePaise).toBe(-10000); expect(t.lines[1]!.cgstPaise).toBe(-900);
  });
  test('B14 round-off: 100.33 goes down 33 paise, 100.50 goes up 50 paise, exact stays', () => {
    const mk = (r: number) => computeBill(spec([L({ qtyMilli: 1000, ratePaise: r, gstRateBp: 0 })], { roundOff: true }));
    expect([mk(10033).totals.roundOff, mk(10033).totals.grandTotal]).toEqual([-33, 10000]);
    expect([mk(10050).totals.roundOff, mk(10050).totals.grandTotal]).toEqual([50, 10100]);
    expect([mk(10000).totals.roundOff, mk(10000).totals.grandTotal]).toEqual([0, 10000]);
  });
  test('B14 round-off off: grand total is the exact sum', () => {
    expect(computeBill(spec([L({ qtyMilli: 1000, ratePaise: 10033, gstRateBp: 0 })])).totals.grandTotal).toBe(10033);
  });
  test('B11 freight with GST is taxed and joins the taxable total; untaxed packing is added as is', () => {
    const t = computeBill(spec([L()], { charges: [{ kind: 'freight', label: 'Freight', amountPaise: 10000, gstRateBp: 1800 }, { kind: 'packing', label: 'Packing', amountPaise: 500 }] }));
    expect(t.totals.taxableTotal).toBe(30000); expect(t.totals.cgst).toBe(2700); expect(t.totals.sgst).toBe(2700);
    expect(t.totals.grandTotal).toBe(30000 + 5400 + 500);
    expect(t.hsnSummary.map((r) => r.hsn)).toEqual(['1234', '-']);
  });
  test('B7 cess is carried on the line and the total', () => {
    const t = computeBill(spec([L({ cessBp: 100 })]));
    expect(t.lines[0]!.cessPaise).toBe(200); expect(t.totals.cess).toBe(200); expect(t.totals.grandTotal).toBe(23800);
  });
  test('B4 mixed rates: HSN summary keeps one row per hsn and rate', () => {
    const t = computeBill(spec([L(), L({ gstRateBp: 500 }), L({ hsn: '9999' })]));
    expect(t.hsnSummary.length).toBe(3);
    expect(t.hsnSummary[0]!.taxablePaise).toBe(40000 / 2);
  });
  test('amount in words matches the grand total', () => {
    expect(computeBill(spec([L({ qtyMilli: 1000, ratePaise: 12345678, gstRateBp: 0 })])).totals.grandTotalWords).toBe('Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Seventy Eight Paise Only');
  });
  test('empty bill: all zeros', () => {
    const t = computeBill(spec([]));
    expect(t.totals.grandTotal).toBe(0); expect(t.totals.grandTotalWords).toBe('Rupees Zero Only');
  });
  test('refuses non-integer values and cess on tax-included prices', () => {
    expect(() => computeBill(spec([L({ ratePaise: 10.5 })]))).toThrow();
    expect(() => computeBill(spec([L({ cessBp: 100 })], { priceIncludesTax: true }))).toThrow();
  });
  test('huge amounts are refused instead of going wrong', () => {
    expect(() => computeBill(spec([L({ qtyMilli: 9e9, ratePaise: 9e9 })]))).toThrow();
  });
});

describe('computeBill: invariants over 300 random lines', () => {
  test('every line amount = taxable + taxes; every total = sum of parts; Dr side equals the sum', () => {
    const r = new Rng(2026);
    for (let n = 0; n < 60; n++) {
      const mode = r.pick(['intra', 'inter', 'none'] as const);
      const lines = Array.from({ length: r.int(1, 8) }, () => L({ qtyMilli: r.int(1, 90000), ratePaise: r.int(0, 500000), gstRateBp: r.pick([0, 500, 1200, 1800, 2800]), ...(r.chance(0.3) ? { discountBp: r.pick([100, 250, 1000]) } : {}) }));
      const incl = r.chance(0.3);
      const t = computeBill(spec(lines, { taxMode: mode, roundOff: r.chance(0.5), priceIncludesTax: incl }));
      let tax = 0, taxable = 0, amt = 0;
      for (const l of t.lines) {
        expect(l.amountPaise).toBe(l.taxableValuePaise + l.cgstPaise + l.sgstPaise + l.igstPaise + l.cessPaise);
        expect(l.cgstPaise).toBe(l.sgstPaise);
        for (const v of Object.values(l)) if (typeof v === 'number') expect(Number.isInteger(v)).toBe(true);
        tax += l.cgstPaise + l.sgstPaise + l.igstPaise; taxable += l.taxableValuePaise; amt += l.amountPaise;
      }
      expect(t.totals.taxableTotal).toBe(taxable);
      expect(t.totals.cgst + t.totals.sgst + t.totals.igst).toBe(tax);
      expect(t.totals.grandTotal).toBe(amt + t.totals.roundOff);
      if (!t.roundOffOn) expect(t.totals.roundOff).toBe(0); else expect(t.totals.grandTotal % 100).toBe(0);
    }
  });
});

describe('makeValidGstin', () => {
  test('E1 shape: 15 characters, state code first, Z at position 14, check character is right', () => {
    for (let s = 1; s <= 50; s++) {
      const g = makeValidGstin('29', s);
      expect(g.length).toBe(15); expect(g.slice(0, 2)).toBe('29'); expect(g[13]).toBe('Z');
      expect(g.slice(2, 12)).toMatch(/^[A-Z]{5}[0-9]{4}[A-Z]$/);
      expect(g[14]).toBe(gstinCheckChar(g.slice(0, 14)));
    }
  });
  test('deterministic, and different seeds give different numbers', () => {
    expect(makeValidGstin('27', 5)).toBe(makeValidGstin('27', 5));
    expect(new Set(Array.from({ length: 30 }, (_, i) => makeValidGstin('27', i))).size).toBeGreaterThan(25);
  });
  test('bad state code throws', () => { expect(() => makeValidGstin('9', 1)).toThrow(); expect(() => makeValidGstin('AB', 1)).toThrow(); });
});
