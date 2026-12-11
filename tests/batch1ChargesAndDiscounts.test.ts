import { describe, expect, it } from 'vitest';
import {
  calculateChargesAndDiscounts,
  grandTotalPaise,
  ChargeDiscountError,
  type CalcContext,
  type ChargeOrDiscountInput,
} from '../src/components/vouchers/chargeDiscountCalculator';

describe('Batch 1 - Charges & Discounts', () => {
  const ctx: CalcContext = {
    isInterstate: false,
    lines: [
      { lineId: 'A', taxablePaise: 100000, gstRatePercent: 5 },
      { lineId: 'B', taxablePaise: 200000, gstRatePercent: 18 },
    ],
  };

  it('throws EMPTY_LINES for empty invoice lines', () => {
    expect(() => calculateChargesAndDiscounts({ ...ctx, lines: [] }, []))
      .toThrowError(ChargeDiscountError);
  });

  it('throws NEGATIVE_AMOUNT for negative charge', () => {
    expect(() =>
      calculateChargesAndDiscounts(ctx, [{
        rowKind: 'charge', amountPaise: -1,
        gstMode: 'composite_principal', ledgerId: 'freight',
      }]),
    ).toThrowError(ChargeDiscountError);
  });

  it('throws NON_INTEGER_AMOUNT for float paise', () => {
    expect(() =>
      calculateChargesAndDiscounts(ctx, [{
        rowKind: 'charge', amountPaise: 100.5,
        gstMode: 'composite_principal', ledgerId: 'freight',
      }]),
    ).toThrowError(ChargeDiscountError);
  });

  it('applies pre-tax trade discount pro-rata across 5% + 18% lines', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'discount', amountPaise: 5000, gstMode: 'pre_tax_trade',
      voucherSide: 'sales', ledgerId: 'cash_discount_allowed',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.slices[0].appliedDiscountPaise).toBe(1667);
    expect(res.slices[1].appliedDiscountPaise).toBe(3333);
    const sum = res.slices.reduce((s, x) => s + x.appliedDiscountPaise, 0);
    expect(sum).toBe(5000);
    expect(res.afterPreTaxDiscount.taxablePaise).toBe(295000);
    expect(res.afterPreTaxDiscount.igstPaise).toBe(0);
  });

  it('composite-principal charge uses principal line rate (18%)', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'charge', amountPaise: 10000,
      gstMode: 'composite_principal', ledgerId: 'freight',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.charges.length).toBe(1);
    expect(res.charges[0].split.taxablePaise).toBe(10000);
    expect(res.charges[0].split.cgstPaise).toBe(900);
    expect(res.charges[0].split.sgstPaise).toBe(900);
    expect(res.charges[0].split.igstPaise).toBe(0);
  });

  it('mixed-highest charge uses highest rate among lines (18%)', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'charge', amountPaise: 10000,
      gstMode: 'mixed_highest', ledgerId: 'freight',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.charges[0].split.cgstPaise).toBe(900);
  });

  it('custom_rate charge honours supplied rate (12%)', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'charge', amountPaise: 10000,
      gstMode: 'custom_rate', customRatePercent: 12, ledgerId: 'freight',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.charges[0].split.cgstPaise).toBe(600);
    expect(res.charges[0].split.sgstPaise).toBe(600);
  });

  it('non_taxable (Rule 33 pure agent) charge produces zero GST', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'charge', amountPaise: 10000,
      gstMode: 'non_taxable', ledgerId: 'reimbursement',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.charges[0].split.cgstPaise).toBe(0);
    expect(res.charges[0].split.sgstPaise).toBe(0);
    expect(res.charges[0].split.igstPaise).toBe(0);
    expect(res.charges[0].split.taxablePaise).toBe(10000);
  });

  it('post-tax cash discount leaves taxable & GST unchanged', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'discount', amountPaise: 2000, gstMode: 'post_tax_cash',
      voucherSide: 'sales', ledgerId: 'cash_discount_allowed',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    expect(res.finalTaxablePaise).toBe(300000);
    expect(res.finalGstPaise.cgstPaise).toBeGreaterThan(0);
    expect(res.cashDiscounts.length).toBe(1);
    expect(res.cashDiscounts[0].amountPaise).toBe(2000);
    expect(res.cashDiscounts[0].side).toBe('sales');
    expect(grandTotalPaise(res)).toBe(res.finalGstPaise.totalPaise - 2000);
  });

  it('post-tax cash discount on Purchase uses Cr Cash Discount Received', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'discount', amountPaise: 2000, gstMode: 'post_tax_cash',
      voucherSide: 'purchase', ledgerId: 'cash_discount_received',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    const crLine = res.entries.find((e) => e.ledgerId === 'cash_discount_received');
    expect(crLine?.type).toBe('Cr');
    expect(crLine?.amountPaise).toBe(2000);
  });

  it('post-tax cash discount on Sales uses Dr Cash Discount Allowed', () => {
    const items: ChargeOrDiscountInput[] = [{
      rowKind: 'discount', amountPaise: 2000, gstMode: 'post_tax_cash',
      voucherSide: 'sales', ledgerId: 'cash_discount_allowed',
    }];
    const res = calculateChargesAndDiscounts(ctx, items);
    const drLine = res.entries.find((e) => e.ledgerId === 'cash_discount_allowed');
    expect(drLine?.type).toBe('Dr');
    expect(drLine?.amountPaise).toBe(2000);
  });

  it('mixed scenario stays balanced', () => {
    const items: ChargeOrDiscountInput[] = [
      { rowKind: 'charge', amountPaise: 10000, gstMode: 'composite_principal', ledgerId: 'freight' },
      { rowKind: 'discount', amountPaise: 5000, gstMode: 'pre_tax_trade', voucherSide: 'sales', ledgerId: 'trade_discount' },
      { rowKind: 'discount', amountPaise: 2000, gstMode: 'post_tax_cash', voucherSide: 'sales', ledgerId: 'cash_discount_allowed' },
    ];
    const res = calculateChargesAndDiscounts(ctx, items);
    const preTaxSum = res.slices.reduce((s, x) => s + x.appliedDiscountPaise, 0);
    expect(preTaxSum).toBe(5000);
    expect(res.charges[0].split.cgstPaise).toBe(900);
    expect(res.charges[0].split.sgstPaise).toBe(900);
    // Batch 7: Sales Freight emits Cr 11,800 (10,000 + 1,800 GST); Cash Discount emits Dr 2,000
    expect(res.totalCreditPaise).toBe(11800);
    expect(res.totalDebitPaise).toBe(2000);
    expect(grandTotalPaise(res)).toBe(res.finalGstPaise.totalPaise - 2000);
  });

  it('base split preserves parity & sum', () => {
    const res = calculateChargesAndDiscounts(ctx, []);
    const base = res.baseGstPaise;
    expect(base.totalPaise)
      .toBe(base.taxablePaise + base.cgstPaise + base.sgstPaise + base.igstPaise);
  });

  it('interstate invoice charges IGST (no CGST/SGST)', () => {
    const res = calculateChargesAndDiscounts(
      { ...ctx, isInterstate: true },
      [{ rowKind: 'charge', amountPaise: 10000, gstMode: 'composite_principal', ledgerId: 'freight' }],
    );
    expect(res.charges[0].split.cgstPaise).toBe(0);
    expect(res.charges[0].split.sgstPaise).toBe(0);
    expect(res.charges[0].split.igstPaise).toBe(1800);
  });
});
