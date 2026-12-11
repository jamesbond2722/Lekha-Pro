import { describe, it, expect } from 'vitest';
import {
  evaluatePurchaseVoucherItc,
  suggestLedgerItcNature,
} from '../electron/engine/gst/purchaseItcCheckEngine';
import { computeSection18_6CapitalGoodsReversal } from '../electron/engine/gst/capitalGoodsDisposalEngine';

describe('Phase 6A: Purchase ITC Check, Capital Goods Choice & Sec 18(6) Disposal', () => {
  it('G7 Example 1: Capital Goods Option A (Take ITC) vs Option B (Capitalise GST)', () => {
    // Option A: Take ITC on ₹1,00,000 + 18% GST (₹18,000)
    const optionA = evaluatePurchaseVoucherItc({
      companyGstScheme: 'REGULAR',
      partyLedgerId: 'led_supp_1',
      supplierRegistrationStatus: 'registered',
      supplierGstin: '29ABCDE1234F1ZW',
      isRcm: false,
      hasValidEinvoice: true,
      lines: [
        {
          lineNo: 1,
          ledgerId: 'led_machinery',
          ledgerName: 'Plant & Machinery',
          isFixedAssetGroup: true,
          ledgerItcNature: 'eligible_capital_goods',
          taxablePaise: 10000000, // ₹1,00,000.00
          gst: { igstPaise: 0, cgstPaise: 900000, sgstPaise: 900000, cessPaise: 0 },
          isCapitalGoodsChoiceCapitaliseGst: false,
        },
      ],
    });

    expect(optionA.hasCapitalGoodsPrompt).toBe(true);
    expect(optionA.totalEligibleItcPaise).toBe(1800000);
    expect(optionA.lines[0].posting.entries[0].amountPaise).toBe(10000000); // Dr Machinery ₹1,00,000
    expect(optionA.lines[0].posting.gstCapitalized).toBe(false);

    // Option B: Capitalise GST -> Dr Machinery ₹1,18,000, Input GST = ₹0
    const optionB = evaluatePurchaseVoucherItc({
      companyGstScheme: 'REGULAR',
      partyLedgerId: 'led_supp_1',
      supplierRegistrationStatus: 'registered',
      supplierGstin: '29ABCDE1234F1ZW',
      isRcm: false,
      hasValidEinvoice: true,
      lines: [
        {
          lineNo: 1,
          ledgerId: 'led_machinery',
          ledgerName: 'Plant & Machinery',
          isFixedAssetGroup: true,
          ledgerItcNature: 'eligible_capital_goods',
          taxablePaise: 10000000,
          gst: { igstPaise: 0, cgstPaise: 900000, sgstPaise: 900000, cessPaise: 0 },
          isCapitalGoodsChoiceCapitaliseGst: true,
        },
      ],
    });

    expect(optionB.totalEligibleItcPaise).toBe(0);
    expect(optionB.totalBlockedOrExpensedGstPaise).toBe(1800000);
    expect(optionB.lines[0].posting.entries[0].amountPaise).toBe(11800000); // Dr Machinery ₹1,18,000
    expect(optionB.lines[0].posting.gstCapitalized).toBe(true);
  });

  it('G7 Example 2: Blocked credit on Catering ₹10,000 + 5% GST triggers prompt and expenses GST', () => {
    const res = evaluatePurchaseVoucherItc({
      companyGstScheme: 'REGULAR',
      partyLedgerId: 'led_caterer',
      supplierRegistrationStatus: 'registered',
      supplierGstin: '29ABCDE1234F1ZW',
      isRcm: false,
      lines: [
        {
          lineNo: 1,
          ledgerId: 'led_catering',
          ledgerName: 'Staff Catering & Food',
          ledgerItcNature: 'ineligible_17_5_food_beverage',
          taxablePaise: 1000000, // ₹10,000.00
          gst: { igstPaise: 0, cgstPaise: 25000, sgstPaise: 25000, cessPaise: 0 },
        },
      ],
    });

    expect(res.hasAnyPromptRequired).toBe(true);
    expect(res.lines[0].legalCitation).toContain('17(5)(b)');
    expect(res.lines[0].posting.entries[0].amountPaise).toBe(1050000); // Dr Catering ₹10,500
    expect(res.totalEligibleItcPaise).toBe(0);
  });

  it('G7 Example 3: Unregistered company never sees ITC dialog and capitalises/expenses GST silently', () => {
    const res = evaluatePurchaseVoucherItc({
      companyGstScheme: 'UNREGISTERED',
      partyLedgerId: 'led_caterer',
      supplierRegistrationStatus: 'registered',
      supplierGstin: '29ABCDE1234F1ZW',
      isRcm: false,
      lines: [
        {
          lineNo: 1,
          ledgerId: 'led_catering',
          ledgerName: 'Staff Catering & Food',
          ledgerItcNature: 'ineligible_17_5_food_beverage',
          taxablePaise: 1000000,
          gst: { igstPaise: 0, cgstPaise: 25000, sgstPaise: 25000, cessPaise: 0 },
        },
      ],
    });

    expect(res.companyCanClaimItc).toBe(false);
    expect(res.hasAnyPromptRequired).toBe(false);
    expect(res.lines[0].posting.entries[0].amountPaise).toBe(1050000);
  });

  it('G7 Example 6: Computes Section 18(6) ITC reversal on sale of capital goods', () => {
    const rev = computeSection18_6CapitalGoodsReversal({
      invoiceDateIso: '2025-04-10',
      disposalDateIso: '2026-04-10', // 5 quarters elapsed -> 25% reduction -> 75% remaining ITC
      originalItcClaimedPaise: 1800000, // ₹18,000
      saleConsiderationPaise: 6000000,  // ₹60,000 -> 18% GST = ₹10,800
      gstRatePercent: 18,
    });

    expect(rev.quartersElapsed).toBe(5);
    expect(rev.remainingItcPaise).toBe(1350000); // ₹13,500 > ₹10,800
    expect(rev.payableOrReversalPaise).toBe(1350000);
    expect(rev.basisApplied).toBe('remaining_itc_18_6');
  });

  it('suggests default ITC nature for existing ledgers accurately', () => {
    expect(suggestLedgerItcNature('Motor Car Expenses', 'Indirect Expenses')).toBe('ineligible_17_5_motor_vehicle');
    expect(suggestLedgerItcNature('Plant & Machinery', 'Fixed Assets')).toBe('eligible_capital_goods');
    expect(suggestLedgerItcNature('Audit Fees', 'Indirect Expenses')).toBe('eligible_services');
  });
});
