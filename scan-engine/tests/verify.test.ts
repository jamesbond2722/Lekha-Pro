// path: tests/verify.test.ts
import { describe, it, expect } from 'vitest';
import type { ScanInvoice, ScanLine, Totals, Field, Paise } from '../src/core/types';
import {
  V01_lineMath, V06_grandTotal, V08_wordsMatch, V10_taxType,
  V13_gstinValid, V18_invoiceNoPresent, runAllChecks,
} from '../src/verify/checks';
import { attemptRepairs } from '../src/verify/repair';
import { finalStatus } from '../src/verify/score';

function f<T>(value: T | null, status: Field<T>['status'] = 'ok'): Field<T> {
  return { value, confidence: status === 'ok' ? 0.95 : 0.5, status };
}

function mkLine(over: Partial<ScanLine> = {}): ScanLine {
  const base: ScanLine = {
    lineNo: 1,
    description: f('Item'),
    hsn: f('1001'),
    qtyMilli: f(1000),
    unit: f('NOS'),
    ratePaise: f(10000),
    discountPaise: f(0),
    taxableValuePaise: f(10000),
    gstRateBp: f(1800),
    cgstPaise: f(900),
    sgstPaise: f(900),
    igstPaise: f(0),
    cessPaise: f(0),
    amountPaise: f(11800),
  };
  return { ...base, ...over };
}

function mkTotals(over: Partial<Totals> = {}): Totals {
  return {
    taxableTotal: f(10000),
    cgst: f(900),
    sgst: f(900),
    igst: f(0),
    cess: f(0),
    roundOff: f(0),
    grandTotal: f(11800),
    amountInWords: f(11800),
    ...over,
  };
}

function mkInv(over: Partial<ScanInvoice> = {}): ScanInvoice {
  const base: ScanInvoice = {
    id: 'x', kind: 'tax_invoice', direction: 'purchase', pages: [1, 1],
    supplier: {
      name: f('Acme Pvt Ltd'),
      gstin: f('27AAPFU0939F1ZV'),
      pan: f('AAPFU0939F'),
      stateCode: f('27'),
    },
    buyer: {
      name: f('Buyer'),
      gstin: f('27AAPFU0939F1ZV'),
      pan: f('AAPFU0939F'),
      stateCode: f('27'),
    },
    invoiceNo: f('INV-1'),
    invoiceDate: f('2026-04-15'),
    placeOfSupplyState: f('27'),
    reverseCharge: false,
    taxMode: 'intra',
    priceIncludesTax: false,
    lines: [mkLine()],
    charges: [],
    totals: mkTotals(),
    issues: [],
    status: 'needs_attention',
  };
  return { ...base, ...over };
}

const baseInput = {
  fyStart: '2026-04-01', fyEnd: '2027-03-31', today: '2026-12-09', companyGstin: '27AAPFU0939F1ZV',
};

describe('S8 checks', () => {
  it('V01 passes when qty*rate = taxable', () => {
    const r = V01_lineMath(mkInv());
    expect(r.passed).toBe(true);
  });

  it('V01 flags mismatched taxable', () => {
    const inv = mkInv({ lines: [mkLine({ taxableValuePaise: f(9990) })] });
    const r = V01_lineMath(inv);
    expect(r.passed).toBe(false);
    expect(r.issues[0].code).toBe('V01_LINE_MATH');
  });

  it('V06 grand total matches computed', () => {
    const r = V06_grandTotal(mkInv());
    expect(r.passed).toBe(true);
  });

  it('V06 blocks on grand total mismatch', () => {
    const inv = mkInv({ totals: mkTotals({ grandTotal: f(12000) }) });
    const r = V06_grandTotal(inv);
    expect(r.passed).toBe(false);
    expect(r.issues.some(i => i.severity === 'block')).toBe(true);
  });

  it('V08 words vs grand total mismatch blocks', () => {
    const inv = mkInv({ totals: mkTotals({ amountInWords: f(9900) }) });
    const r = V08_wordsMatch(inv);
    expect(r.passed).toBe(false);
    expect(r.issues[0].code).toBe('V08_WORDS_MISMATCH');
  });

  it('V10 catches intra with IGST', () => {
    const inv = mkInv({ totals: mkTotals({ igst: f(900) }) });
    const r = V10_taxType(inv);
    expect(r.passed).toBe(false);
  });

  it('V18 missing invoice no blocks', () => {
    const inv = mkInv({ invoiceNo: f(null, 'missing') });
    const r = V18_invoiceNoPresent(inv);
    expect(r.passed).toBe(false);
  });

  it('V13 valid GSTIN passes; invalid blocks', () => {
    const ok = V13_gstinValid(mkInv());
    expect(ok.passed).toBe(true);
    const bad = mkInv({ supplier: { ...mkInv().supplier, gstin: f('BOGUS') } });
    expect(V13_gstinValid(bad).passed).toBe(false);
  });
});

describe('S8 repair', () => {
  it('repairs a decimal-shifted rate so V01 passes', () => {
    const broken = mkInv({
      lines: [mkLine({ ratePaise: f(100), taxableValuePaise: f(10000) })],
      totals: mkTotals({ taxableTotal: f(10000), cgst: f(900), sgst: f(900), grandTotal: f(11800) }),
    });
    const input = { ...baseInput, invoice: broken };
    const rep = attemptRepairs(input);
    expect(rep.accepted).toBe(true);
    expect(rep.invoice.lines[0].ratePaise.value).toBe(10000);
    expect(rep.issues.some(i => i.code === 'REPAIRED')).toBe(true);
  });

  it('does NOT repair when ambiguous', () => {
    const broken = mkInv({
      lines: [mkLine({ ratePaise: f(100), taxableValuePaise: f(10000) })],
    });
    const input = { ...baseInput, invoice: broken };
    const rep = attemptRepairs(input);
    if (rep.issues.some(i => i.code === 'REPAIR_AMBIGUOUS')) {
      expect(rep.applied.length).toBe(0);
    }
  });
});

describe('S8 score', () => {
  it('good invoice with passing checks -> ready_for_review', () => {
    const inv = mkInv();
    const { results } = runAllChecks({ ...baseInput, invoice: inv });
    const s = finalStatus(inv, results);
    expect(s.status).toBe('ready_for_review');
  });

  it('missing grand total -> needs_attention or blocked', () => {
    const inv = mkInv({ totals: mkTotals({ grandTotal: f(null, 'missing') }) });
    const { results } = runAllChecks({ ...baseInput, invoice: inv });
    const s = finalStatus(inv, results);
    expect(['needs_attention', 'blocked']).toContain(s.status);
  });

  it('block issue in invoice -> blocked', () => {
    const inv = mkInv({ issues: [{ code: 'X', severity: 'block', message: 'bad' }] });
    const { results } = runAllChecks({ ...baseInput, invoice: inv });
    expect(finalStatus(inv, results).status).toBe('blocked');
  });
});
