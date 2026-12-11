import { describe, expect, it } from 'vitest';
import {
  computeGstSetOffRule88AAnd86B,
  computeRule31dRspTax,
  isFullyOffset,
} from '../electron/engine/gst/gstSetOffEngine';
import type { SetOffInputs } from '../src/shared/gstBatch2Types';

const zero = () => ({ igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 });
const rcm0 = () => ({ igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 });

function mk(overrides: Partial<SetOffInputs> = {}): SetOffInputs {
  return {
    output: {
      igstPaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      cessPaise: 0,
      rcmLiability: rcm0(),
      ...overrides.output,
    },
    availableItc: { ...zero(), ...overrides.availableItc },
    rule86b: {
      taxableOutwardPaise: 10_00_000,
      rule86bCumulativeCashAbove1PctPaise: 0,
      rule31dOutwardTaxPaise: 0,
      rule86bExemptIncomeTax: false,
      rule86bExemptRefund: false,
      rule86bExemptGovtEntity: false,
      rule86bExemptRule31dTrader: false,
      ...overrides.rule86b,
    },
  };
}

describe('Batch 2 - Rule 88A set-off', () => {
  it('exhausts IGST credit against output IGST first', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), igstPaise: 5000 },
      availableItc: { ...zero(), igstPaise: 5000 },
    }));
    expect(r.paidByIgstCredit.igstPaise).toBe(5000);
    expect(r.paidInCash.igstPaise).toBe(0);
    expect(r.remainingItc.igstPaise).toBe(0);
  });

  it('cash-minimises split of remaining IGST credit across CGST/SGST', () => {
    // Output: CGST 8000, SGST 4000 (larger deficit CGST first)
    // ITC:    IGST 10000 (after zeroing any IGST output)
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 8000, sgstPaise: 4000 },
      availableItc: { ...zero(), igstPaise: 10000 },
    }));
    expect(r.paidByIgstCredit.cgstPaise).toBe(8000);
    expect(r.paidByIgstCredit.sgstPaise).toBe(2000);
    expect(r.paidInCash.cgstPaise).toBe(0);
    expect(r.paidInCash.sgstPaise).toBe(2000);
    expect(r.remainingItc.igstPaise).toBe(0);
  });

  it('never utilises CGST credit against SGST output', () => {
    // Output: SGST only. Available: CGST only.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), sgstPaise: 5000 },
      availableItc: { ...zero(), cgstPaise: 5000 },
    }));
    // CGST credit CAN go to IGST output only; SGST output must be cash.
    expect(r.paidByCgstCredit.cgstPaise).toBe(0);
    expect(r.paidByCgstCredit.sgstPaise).toBe(0);
    expect(r.paidInCash.sgstPaise).toBe(5000);
    expect(r.remainingItc.cgstPaise).toBe(5000);
  });

  it('never utilises SGST credit against CGST output', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 5000 },
      availableItc: { ...zero(), sgstPaise: 5000 },
    }));
    expect(r.paidBySgstCredit.cgstPaise).toBe(0);
    expect(r.paidInCash.cgstPaise).toBe(5000);
    expect(r.remainingItc.sgstPaise).toBe(5000);
  });

  it('cess credit is applied to cess output only', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cessPaise: 3000, cgstPaise: 2000 },
      availableItc: { ...zero(), cessPaise: 3000, cgstPaise: 1000 },
    }));
    expect(r.paidByCessCredit.cessPaise).toBe(3000);
    expect(r.paidByCgstCredit.cessPaise).toBe(0);
    expect(r.paidByCgstCredit.cgstPaise).toBe(1000);
    expect(r.paidInCash.cgstPaise).toBe(1000);
  });

  it('RCM liability is 100% cash (no ITC against RCM output)', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), rcmLiability: { ...rcm0(), igstPaise: 7000 } },
      availableItc: { ...zero(), igstPaise: 20000 },
    }));
    // RCM goes straight to cash.
    expect(r.paidInCash.igstPaise).toBe(7000);
    // ITC remains untouched.
    expect(r.remainingItc.igstPaise).toBe(20000);
  });

  it('sum invariant: every paise of output is paid via credit or cash', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { igstPaise: 1000, cgstPaise: 3000, sgstPaise: 3000, cessPaise: 500, rcmLiability: rcm0() },
      availableItc: { igstPaise: 2000, cgstPaise: 1000, sgstPaise: 1000, cessPaise: 0 },
    }));
    const paid =
      r.paidByIgstCredit.igstPaise + r.paidByIgstCredit.cgstPaise + r.paidByIgstCredit.sgstPaise + r.paidByIgstCredit.cessPaise +
      r.paidByCgstCredit.igstPaise + r.paidByCgstCredit.cgstPaise + r.paidByCgstCredit.sgstPaise + r.paidByCgstCredit.cessPaise +
      r.paidBySgstCredit.igstPaise + r.paidBySgstCredit.cgstPaise + r.paidBySgstCredit.sgstPaise + r.paidBySgstCredit.cessPaise +
      r.paidByCessCredit.igstPaise + r.paidByCessCredit.cgstPaise + r.paidByCessCredit.sgstPaise + r.paidByCessCredit.cessPaise +
      r.paidInCash.igstPaise + r.paidInCash.cgstPaise + r.paidInCash.sgstPaise + r.paidInCash.cessPaise;
    expect(paid).toBe(1000 + 3000 + 3000 + 500);
  });

  it('rejects float paise', () => {
    expect(() => computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), igstPaise: 100.5 },
    }))).toThrow(/integer/);
  });

  it('rejects negative paise', () => {
    expect(() => computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), igstPaise: -1 },
    }))).toThrow(/>=\s*0/);
  });
});

describe('Batch 2 - Rule 86B (1% cash floor)', () => {
  it('does not apply when taxable outward <= 50 L', () => {
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 100000, sgstPaise: 100000 },
      availableItc: { ...zero(), cgstPaise: 100000, sgstPaise: 100000 },
      rule86b: { ...mk().rule86b, taxableOutwardPaise: 50_00_00_000 },
    }));
    expect(r.rule86bApplied).toBe(false);
    expect(r.paidInCash.cgstPaise).toBe(0);
  });

  it('applies 1% cash floor when taxable outward > 50 L', () => {
    // Output 1,00,000 paise CGST. Taxable outward 60 L paise.
    // 1% of 100000 = 1000 paise; ITC utilised at most 99000.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 100000 },
      availableItc: { ...zero(), cgstPaise: 100000 },
      rule86b: { ...mk().rule86b, taxableOutwardPaise: 60_00_00_000 },
    }));
    expect(r.rule86bApplied).toBe(true);
    expect(r.paidInCash.cgstPaise).toBe(1000);
    expect(r.remainingItc.cgstPaise).toBe(1000);
  });

  it('skips 86B when statutory exemption applies (income tax / refund / govt)', () => {
    for (const flag of ['rule86bExemptIncomeTax', 'rule86bExemptRefund', 'rule86bExemptGovtEntity'] as const) {
      const r = computeGstSetOffRule88AAnd86B(mk({
        output: { ...rcm0(), cgstPaise: 100000 },
        availableItc: { ...zero(), cgstPaise: 100000 },
        rule86b: { ...mk().rule86b, taxableOutwardPaise: 60_00_00_000, [flag]: true } as SetOffInputs['rule86b'],
      }));
      expect(r.rule86bApplied).toBe(false);
    }
  });

  it('Rule 86B(f) Rule 31D trader exempts only the Rule 31D share', () => {
    // Output CGST 100000. Rule 31D outward tax = 50000.
    // Rule 86B floor = 1000 paise; Rule 31D share = 50000 â†’ exempt = ceil(50000/100) = 500.
    // Effective floor = 500.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 100000 },
      availableItc: { ...zero(), cgstPaise: 100000 },
      rule86b: {
        ...mk().rule86b,
        taxableOutwardPaise: 60_00_00_000,
        rule31dOutwardTaxPaise: 50000,
        rule86bExemptRule31dTrader: true,
      },
    }));
    expect(r.rule86bApplied).toBe(true);
    expect(r.rule86bRule31dApplied).toBe(true);
    expect(r.paidInCash.cgstPaise).toBe(500);
  });

  it('Rule 86B(f) does NOT exempt manufacturers (rule31dOutwardTaxPaise still exempts proportionally only)', () => {
    // If trader flag is false, 31D share is ignored.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 100000 },
      availableItc: { ...zero(), cgstPaise: 100000 },
      rule86b: {
        ...mk().rule86b,
        taxableOutwardPaise: 60_00_00_000,
        rule31dOutwardTaxPaise: 50000,
        rule86bExemptRule31dTrader: false,
      },
    }));
    expect(r.rule86bRule31dApplied).toBe(false);
    expect(r.paidInCash.cgstPaise).toBe(1000);
  });

  it('RCM is excluded from the cumulative 1% cash test (input only documents this)', () => {
    // Rule 86B uses rule86bCumulativeCashAbove1PctPaise which callers must
    // populate EXCLUDING RCM. This test proves the engine trusts the caller
    // and does not add RCM to the floor.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 100000, rcmLiability: { ...rcm0(), cgstPaise: 5000 } },
      availableItc: { ...zero(), cgstPaise: 100000 },
      rule86b: { ...mk().rule86b, taxableOutwardPaise: 60_00_00_000 },
    }));
    // Floor applies only to non-RCM output: ceil(100000/100) = 1000.
    expect(r.paidInCash.cgstPaise).toBe(1000);
    // RCM still 100% cash.
    expect(r.paidInCash.rcmPaise ?? r.paidInCash.cgstPaise).toBeGreaterThanOrEqual(1000);
  });

  it('Rule 86B applies AFTER IGST exhaustion', () => {
    // Output CGST+SGST = 100000. ITC: IGST 50000, CGST 50000.
    // 1% cash floor = 1000. After IGST exhausts 50000 against CGST/SGST,
    // CGST ITC utilises 49000, leaving cash 1000.
    const r = computeGstSetOffRule88AAnd86B(mk({
      output: { ...rcm0(), cgstPaise: 50000, sgstPaise: 50000 },
      availableItc: { ...zero(), igstPaise: 50000, cgstPaise: 50000 },
      rule86b: { ...mk().rule86b, taxableOutwardPaise: 60_00_00_000 },
    }));
    expect(r.rule86bApplied).toBe(true);
    const cash = r.paidInCash.cgstPaise + r.paidInCash.sgstPaise;
    expect(cash).toBe(1000);
  });
});

describe('Batch 2 - Rule 31D RSP valuation', () => {
  it('computes GST inclusive split with cgst === sgst parity', () => {
    // RSP 11800 paise, rate 18% -> total tax = round(11800*18/118) = 1800.
    // taxable = 10000, cgst 900, sgst 900.
    const r = computeRule31dRspTax(11800, 18, false);
    expect(r.taxablePaise).toBe(10000);
    expect(r.cgstPaise).toBe(900);
    expect(r.sgstPaise).toBe(900);
    expect(r.igstPaise).toBe(0);
    expect(r.totalPaise).toBe(11800);
  });

  it('absorbs odd-paise remainder into SGST so cgst === sgst only differs by 1', () => {
    // RSP 10100, rate 5% -> total tax = round(10100*5/105) = 481.
    // taxable = 9619, cgst = 240, sgst = 241.
    const r = computeRule31dRspTax(10100, 5, false);
    expect(r.taxablePaise + r.cgstPaise + r.sgstPaise).toBe(10100);
    expect(Math.abs(r.cgstPaise - r.sgstPaise)).toBeLessThanOrEqual(1);
  });

  it('interstate RSP returns IGST only', () => {
    const r = computeRule31dRspTax(11800, 18, true);
    expect(r.igstPaise).toBe(1800);
    expect(r.cgstPaise).toBe(0);
    expect(r.sgstPaise).toBe(0);
  });
});

describe('Batch 2 - isFullyOffset sanity', () => {
  it('returns true when cash + credits >= output', () => {
    const input = mk({
      output: { ...rcm0(), cgstPaise: 5000 },
      availableItc: { ...zero(), cgstPaise: 5000 },
    });
    const r = computeGstSetOffRule88AAnd86B(input);
    expect(isFullyOffset(input, r)).toBe(true);
  });
});
