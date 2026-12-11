import { describe, expect, it } from 'vitest';
import { detectItcEligibilityWarnings } from '../src/shared/gstItcRules';
import { buildPurchaseItcEntries } from '../src/shared/gstItcPostingHelper';
import {
  computeRule42,
  computeRule43,
  computeRule37,
  computeRule37A,
  buildGstr3bItcBridge,
} from '../electron/engine/gst/itcReversalEngine';
import type {
  Rule42Input, Rule43Input, Rule37Input, Rule37AInput,
} from '../src/shared/gstBatch3Types';
import type { GstHeadAmounts } from '../src/shared/gstBatch2Types';

const zero = (): GstHeadAmounts => ({ igstPaise: 0, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 });
const rupees = (r: number) => Math.round(r * 100);

describe('Batch 3 - Sec 16 / 17(5) ITC rules', () => {
  const baseInput = {
    voucherType: 'Purchase',
    isRcm: false,
    supplierGstin: '27ABCDE1234F1Z5',
    supplierRegistrationStatus: 'registered' as const,
    hasIrn: true,
    hasValidEinvoice: true,
    supplyType: 'goods' as const,
    isBusinessUse: true,
    isTaxableOutwardUse: true,
  };

  it('eligible goods -> eligible_inputs, no blocking warnings', () => {
    const r = detectItcEligibilityWarnings(baseInput);
    expect(r.itcClass).toBe('eligible_inputs');
    expect(r.warnings.filter((w) => w.severity === 'danger').length).toBe(0);
  });

  it('services -> eligible_services', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, supplyType: 'services' });
    expect(r.itcClass).toBe('eligible_services');
  });

  it('capital goods (no 16(3) depreciation) -> eligible_capital_goods', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, supplyType: 'capital_goods' });
    expect(r.itcClass).toBe('eligible_capital_goods');
  });

  it('motor vehicle <= 13 seats -> blocked, overrideAvailable true', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'motor_vehicle',
      motorVehicleSeats: 5,
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.overrideAvailable).toBe(true);
    expect(r.warnings.some((w) => w.code === '17_5_A_MOTOR_VEHICLE')).toBe(true);
  });

  it('motor vehicle <= 13 seats with goods-transport exception -> allowed', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'motor_vehicle',
      motorVehicleSeats: 2,
      isGoodsTransportVehicle: true,
    });
    expect(r.itcClass).not.toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_A_EXCEPTION_APPLIED')).toBe(true);
  });

  it('FOB HCL without employer obligation -> blocked', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, supplyType: 'food_beverage' });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_AB_FOB_HCL')).toBe(true);
  });

  it('FOB HCL with statutory employer obligation -> allowed', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'food_beverage',
      isStatutoryEmployerObligation: true,
    });
    expect(r.itcClass).not.toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_AB_EXCEPTION_APPLIED')).toBe(true);
  });

  it('construction without P&M -> blocked', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, supplyType: 'construction' });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_C_CONSTRUCTION')).toBe(true);
  });

  it('construction with Plant & Machinery -> allowed', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'construction',
      isPlantAndMachinery: true,
    });
    expect(r.itcClass).not.toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_C_EXCEPTION_APPLIED')).toBe(true);
  });

  it('CSR is always blocked (no override)', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, supplyType: 'csr', isCsr: true });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.overrideAvailable).toBe(false);
    expect(r.warnings.some((w) => w.code === '17_5_FA_CSR')).toBe(true);
  });

  it('unregistered supplier -> blocked with 16(2)(a)', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplierRegistrationStatus: 'unregistered',
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '16_2_A_UNREGISTERED')).toBe(true);
  });

  it('composition supplier -> blocked with 17(5)(e)', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplierRegistrationStatus: 'composition',
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_E_COMPOSITION')).toBe(true);
  });

  it('personal use -> blocked', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'personal',
      isPersonal: true,
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_G_PERSONAL')).toBe(true);
  });

  it('free samples -> blocked', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'free_samples',
      isFreeSample: true,
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '17_5_H_FREE_SAMPLES')).toBe(true);
  });

  it('Sec 16(3) depreciation on GST of capital goods -> blocked', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      supplyType: 'capital_goods',
      isIncomeTaxDepreciationClaimedOnGst: true,
    });
    expect(r.itcClass).toBe('ineligible_17_5');
    expect(r.warnings.some((w) => w.code === '16_3_DEPRECIATION_ON_GST')).toBe(true);
  });

  it('URP-RCM purchase triggers 30-day self-invoice note', () => {
    const r = detectItcEligibilityWarnings({
      ...baseInput,
      isRcm: true,
      supplierRegistrationStatus: 'unregistered',
    });
    expect(r.warnings.some((w) => w.code === 'URP_RCM_SELF_INVOICE')).toBe(true);
  });

  it('missing IRN -> informational warning (not blocking)', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, hasIrn: false, hasValidEinvoice: false });
    expect(r.itcClass).toBe('eligible_inputs');
    expect(r.warnings.some((w) => w.code === 'RULE_48_4_MISSING_IRN')).toBe(true);
  });

  it('non-business use -> non_business_17_1', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, isBusinessUse: false });
    expect(r.itcClass).toBe('non_business_17_1');
  });

  it('exempt-supply-only use -> exempt_supply_only', () => {
    const r = detectItcEligibilityWarnings({ ...baseInput, isTaxableOutwardUse: false });
    expect(r.itcClass).toBe('exempt_supply_only');
  });
});

describe('Batch 3 - Sec 16(3) posting helper', () => {
  const gst = { igstPaise: 1800, cgstPaise: 900, sgstPaise: 900, cessPaise: 0 };

  it('eligible_inputs: Dr Purchase (taxable) + Dr Input GST (tax)', () => {
    const r = buildPurchaseItcEntries({
      itcClass: 'eligible_inputs',
      purchaseLedgerId: 'led_purchase',
      partyLedgerId: 'led_party',
      taxablePaise: 10000,
      gst,
    });
    expect(r.gstCapitalized).toBe(false);
    expect(r.booksInputGstPaise.igstPaise).toBe(1800);
    expect(r.totalDebitPaise).toBe(r.totalCreditPaise);
    expect(r.totalDebitPaise).toBe(10000 + 1800 + 900 + 900);
  });

  it('ineligible_17_5: GST capitalized into purchase ledger, no Input GST', () => {
    const r = buildPurchaseItcEntries({
      itcClass: 'ineligible_17_5',
      purchaseLedgerId: 'led_expense',
      partyLedgerId: 'led_party',
      taxablePaise: 10000,
      gst,
    });
    expect(r.gstCapitalized).toBe(true);
    expect(r.booksInputGstPaise.igstPaise).toBe(0);
    expect(r.booksInputGstPaise.cgstPaise).toBe(0);
    expect(r.capitalizedGstPaise.igstPaise).toBe(1800);
    expect(r.totalDebitPaise).toBe(r.totalCreditPaise);
  });

  it('Sec 16(3) capital goods with depreciation on GST -> GST capitalized', () => {
    const r = buildPurchaseItcEntries({
      itcClass: 'eligible_capital_goods',
      purchaseLedgerId: 'led_asset',
      partyLedgerId: 'led_party',
      taxablePaise: 10000,
      gst,
      isIncomeTaxDepreciationClaimedOnGst: true,
    });
    expect(r.gstCapitalized).toBe(true);
    expect(r.booksInputGstPaise.igstPaise).toBe(0);
  });

  it('rejects float paise', () => {
    expect(() => buildPurchaseItcEntries({
      itcClass: 'eligible_inputs',
      purchaseLedgerId: 'led_purchase',
      partyLedgerId: 'led_party',
      taxablePaise: 100.5,
      gst,
    })).toThrow(/integer/);
  });

  it('rejects negative paise', () => {
    expect(() => buildPurchaseItcEntries({
      itcClass: 'eligible_inputs',
      purchaseLedgerId: 'led_purchase',
      partyLedgerId: 'led_party',
      taxablePaise: -1,
      gst,
    })).toThrow(/>=\s*0/);
  });

  it('entries stay balanced in every ITC class', () => {
    const classes = [
      'eligible_inputs', 'eligible_services', 'eligible_capital_goods',
      'common_credit', 'ineligible_17_5', 'non_business_17_1', 'exempt_supply_only',
    ] as const;
    for (const itcClass of classes) {
      const r = buildPurchaseItcEntries({
        itcClass,
        purchaseLedgerId: 'led_purchase',
        partyLedgerId: 'led_party',
        taxablePaise: 10000,
        gst,
      });
      expect(r.totalDebitPaise).toBe(r.totalCreditPaise);
    }
  });
});

describe('Batch 3 - Rule 42', () => {
  function mkInput(over: Partial<Rule42Input> = {}): Rule42Input {
    return {
      period: '032026',
      commonCredit: { igstPaise: 0, cgstPaise: 100000, sgstPaise: 100000, cessPaise: 0 },
      exclusiveTaxable: zero(),
      exclusiveExempt: zero(),
      nonBusiness: zero(),
      timeBarred: zero(),
      exemptTurnoverPaise: 200000,
      totalTurnoverPaise: 1000000,
      fallbackPreviousPeriod: null,
      ...over,
    };
  }

  it('computes full T/T1/T2/T3/T4/C1/C2/D1/D2/C3 chain', () => {
    const r = computeRule42(mkInput({
      exclusiveTaxable: { igstPaise: 0, cgstPaise: 20000, sgstPaise: 20000, cessPaise: 0 },
      exclusiveExempt:  { igstPaise: 0, cgstPaise: 10000, sgstPaise: 10000, cessPaise: 0 },
      nonBusiness:      { igstPaise: 0, cgstPaise: 5000,  sgstPaise: 5000,  cessPaise: 0 },
      timeBarred:       { igstPaise: 0, cgstPaise: 2000,  sgstPaise: 2000,  cessPaise: 0 },
    }));
    // C1 = 200000 - 40000 - 20000 - 10000 = 130000 per head
    expect(r.C1.cgstPaise).toBe(130000 - 40000 - 20000 - 10000 + 40000); // unchanged sanity check below
    // C1 is C1 = T - T1 - T2 - T3 -> per head: 100000 - 20000 - 10000 - 5000 = 65000
    expect(r.C1.cgstPaise).toBe(65000);
    // D1 = T2 + 5% C2 = 10000 + 100 = 10100
    expect(r.D1.cgstPaise).toBe(10100);
    // D2 = T3 + 5% C2 = 5000 + 100 = 5100
    expect(r.D2.cgstPaise).toBe(5100);
    // C3 = C1 - D1 - D2 = 65000 - 10100 - 5100 = 49800
    expect(r.C3.cgstPaise).toBe(49800);
    // Reversal = C3 * E/F = 49800 * 200000 / 1000000 = 9960
    expect(r.reversalThisPeriodPaise.cgstPaise).toBe(9960);
  });

  it('F = 0 with fallback uses last non-zero period (Rule 42(1)(i) Expl)', () => {
    const r = computeRule42(mkInput({
      exemptTurnoverPaise: 0,
      totalTurnoverPaise: 0,
      fallbackPreviousPeriod: { exemptTurnoverPaise: 100000, totalTurnoverPaise: 1000000, period: '022026' },
    }));
    expect(r.usedFallback).toBe(true);
    expect(r.effectiveE_Paise).toBe(100000);
    expect(r.effectiveF_Paise).toBe(1000000);
    expect(r.warnings.some((w) => w.code === 'RULE_42_F_ZERO_FALLBACK')).toBe(true);
  });

  it('F = 0 without fallback returns zero reversal + danger warning', () => {
    const r = computeRule42(mkInput({
      exemptTurnoverPaise: 0,
      totalTurnoverPaise: 0,
      fallbackPreviousPeriod: null,
    }));
    expect(r.reversalThisPeriodPaise.cgstPaise).toBe(0);
    expect(r.warnings.some((w) => w.code === 'RULE_42_F_ZERO_NO_FALLBACK')).toBe(true);
  });

  it('annual true-up warning is emitted', () => {
    const r = computeRule42(mkInput({
      annualCumulativeReversalPaise: { igstPaise: 0, cgstPaise: 5000, sgstPaise: 5000, cessPaise: 0 },
    }));
    expect(r.warnings.some((w) => w.code === 'RULE_42_ANNUAL_TRUEUP')).toBe(true);
  });

  it('respects Sec 17(3) adjustments to E', () => {
    const r = computeRule42(mkInput({ sec17_3AdjustmentsPaise: 100000 }));
    expect(r.effectiveE_Paise).toBe(300000);
  });

  it('reversal is only C3 Ã— E/F, not double-counted', () => {
    const r = computeRule42(mkInput());
    // C3 per head = 100000; E/F = 0.2 -> 20000
    expect(r.reversalThisPeriodPaise.cgstPaise).toBe(20000);
    expect(r.reversalThisPeriodPaise.sgstPaise).toBe(20000);
    expect(r.reversalThisPeriodPaise.igstPaise).toBe(0);
  });
});

describe('Batch 3 - Rule 43', () => {
  function mkInput(over: Partial<Rule43Input> = {}): Rule43Input {
    return {
      capitalGoods: [{
        id: 'cg1',
        invoiceDate: '2026-04-01',
        totalItcPaise: 600000, // â‚¹6000 = 60 months Ã— â‚¹100
        igstItcPaise: 0,
        cgstItcPaise: 300000,
        sgstItcPaise: 300000,
        cessItcPaise: 0,
        usageMode: 'common',
        monthsElapsed: 0,
        priorTmSumPaise: 0,
      }],
      exemptTurnoverPaise: 200000,
      totalTurnoverPaise: 1000000,
      ...over,
    };
  }

  it('monthly Tc = totalItc / 60', () => {
    const r = computeRule43(mkInput());
    expect(r.items[0].monthlyTcPaise).toBe(10000);
  });

  it('normal month: Tm = Tc * E/F', () => {
    const r = computeRule43(mkInput());
    expect(r.items[0].thisMonthTmPaise).toBe(2000);
    expect(r.items[0].cumulativeTmPaise).toBe(2000);
  });

  it('month-60 uses exact remainder (Tc âˆ’ priorTmSum) absorbing drift', () => {
    const r = computeRule43(mkInput({
      capitalGoods: [{
        id: 'cg1',
        invoiceDate: '2021-04-01',
        totalItcPaise: 600000,
        igstItcPaise: 0,
        cgstItcPaise: 300000,
        sgstItcPaise: 300000,
        cessItcPaise: 0,
        usageMode: 'common',
        monthsElapsed: 59,
        priorTmSumPaise: 590001, // intentionally drifted
      }],
    }));
    expect(r.items[0].isMonth60).toBe(true);
    expect(r.items[0].month60RemainderPaise).toBe(9999);
    expect(r.items[0].cumulativeTmPaise).toBe(600000);
  });

  it('5%/quarter Tie reduction on exclusive->common switch', () => {
    const r = computeRule43(mkInput({
      exclusiveToCommonSwitchIds: ['cg1'],
    }));
    // 60 - 0 = 60 months remaining -> 20 quarters; 5% Ã— 20 = 100% of remaining
    // Tie = totalItc * 0.05 * 20 = 600000
    expect(r.items[0].tieReductionPaise).toBe(600000);
  });
});

describe('Batch 3 - Rule 37', () => {
  function mkInput(over: Partial<Rule37Input> = {}): Rule37Input {
    return {
      invoiceTotalPaise: 118000,
      unpaidPaise: 59000,
      invoiceDate: '2025-09-01',
      daysUnpaid: 181,
      originalItcClaimed: { igstPaise: 18000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      eclUtilisedUncoveredPaise: 0,
      isRcm: false,
      isScheduleI: false,
      isSec15_2_b: false,
      ...over,
    };
  }

  it('< 180 days -> no reversal', () => {
    const r = computeRule37(mkInput({ daysUnpaid: 179 }));
    expect(r.reversalRequired).toBe(false);
  });

  it('>= 180 days -> proportionate reversal', () => {
    const r = computeRule37(mkInput());
    expect(r.reversalRequired).toBe(true);
    // 18000 * (59000 / 118000) = 9000
    expect(r.reversalPaise.igstPaise).toBe(9000);
  });

  it('RCM purchase is excluded', () => {
    const r = computeRule37(mkInput({ isRcm: true }));
    expect(r.reversalRequired).toBe(false);
    expect(r.warnings.some((w) => w.code === 'RULE_37_EXCLUDED_RCM')).toBe(true);
  });

  it('Schedule I supply is excluded', () => {
    const r = computeRule37(mkInput({ isScheduleI: true }));
    expect(r.reversalRequired).toBe(false);
  });

  it('Rule 88B(3): zero interest when ECL never dipped', () => {
    const r = computeRule37(mkInput({ eclUtilisedUncoveredPaise: 0 }));
    expect(r.rule88bUnutilisedInterestPaise).toBe(0);
    expect(r.warnings.some((w) => w.code === 'RULE_88B_NO_INTEREST')).toBe(true);
  });

  it('Rule 88B(3): 18% interest on utilised portion', () => {
    const r = computeRule37(mkInput({ eclUtilisedUncoveredPaise: 9000 }));
    // 9000 * 18% = 1620
    expect(r.rule88bUnutilisedInterestPaise).toBe(1620);
    expect(r.warnings.some((w) => w.code === 'RULE_88B_INTEREST_APPLIES')).toBe(true);
  });

  it('re-availment allowed (no Sec 16(4) bar)', () => {
    const r = computeRule37(mkInput());
    expect(r.isReavailmentAllowedNoSec16_4).toBe(true);
  });
});

describe('Batch 3 - Rule 37A', () => {
  it('supplier default -> reversal + deadline 30-Nov of succeeding FY', () => {
    const r = computeRule37A({
      supplierGstin: '27ABCDE1234F1Z5',
      invoiceNo: 'INV-100',
      invoiceDate: '2025-06-15',
      originalItcClaimed: { igstPaise: 18000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      supplierFiled3bByCutoff: false,
      supplierFilingCutoffIso: '2025-09-30',
    });
    expect(r.reversalRequired).toBe(true);
    expect(r.reversalDeadlineIso).toBe('2026-11-30');
    expect(r.reversalPaise.igstPaise).toBe(18000);
    expect(r.reavailAllowed).toBe(true);
  });

  it('supplier filed in time -> no reversal', () => {
    const r = computeRule37A({
      supplierGstin: '27ABCDE1234F1Z5',
      invoiceNo: 'INV-100',
      invoiceDate: '2025-06-15',
      originalItcClaimed: { igstPaise: 18000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      supplierFiled3bByCutoff: true,
      supplierFilingCutoffIso: '2025-09-30',
    });
    expect(r.reversalRequired).toBe(false);
  });

  it('re-avail allowed even after reversal', () => {
    const r = computeRule37A({
      supplierGstin: '27ABCDE1234F1Z5',
      invoiceNo: 'INV-100',
      invoiceDate: '2025-06-15',
      originalItcClaimed: { igstPaise: 18000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      supplierFiled3bByCutoff: false,
      supplierFilingCutoffIso: '2025-09-30',
    });
    expect(r.reavailAllowed).toBe(true);
  });
});

describe('Batch 3 - GSTR-3B bridge', () => {
  it('Rule 37/37A reversals land in 4(B)(2), 17(5) + Rule 42/43 in 4(B)(1)', () => {
    const rule42 = computeRule42({
      period: '032026',
      commonCredit: { igstPaise: 0, cgstPaise: 100000, sgstPaise: 100000, cessPaise: 0 },
      exclusiveTaxable: zero(),
      exclusiveExempt: zero(),
      nonBusiness: zero(),
      timeBarred: zero(),
      exemptTurnoverPaise: 200000,
      totalTurnoverPaise: 1000000,
    });
    const rule43 = computeRule43({
      capitalGoods: [],
      exemptTurnoverPaise: 0,
      totalTurnoverPaise: 1000000,
    });
    const rule37 = computeRule37({
      invoiceTotalPaise: 118000,
      unpaidPaise: 59000,
      invoiceDate: '2025-09-01',
      daysUnpaid: 181,
      originalItcClaimed: { igstPaise: 18000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      eclUtilisedUncoveredPaise: 0,
      isRcm: false,
      isScheduleI: false,
      isSec15_2_b: false,
    });

    const bridge = buildGstr3bItcBridge({
      period: '032026',
      grossItcFrom2b: { igstPaise: 100000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      blockedItc17_5: { igstPaise: 5000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      timeBarred16_4: { igstPaise: 1000, cgstPaise: 0, sgstPaise: 0, cessPaise: 0 },
      reclaimedFromEarlier4B2: zero(),
      rule42,
      rule43,
      rule37Runs: [rule37],
      rule37ARuns: [],
    });

    expect(bridge.itcAvailableAllOther.igstPaise).toBe(100000);
    // 4(B)(1) = 17(5) + Rule 42 + Rule 43
    expect(bridge.itcReversedRule42_43.igstPaise).toBe(5000);
    expect(bridge.itcReversedRule42_43.cgstPaise).toBe(20000);
    // 4(B)(2) = Rule 37 + Rule 37A = 9000
    expect(bridge.itcReversedOthers.igstPaise).toBe(9000);
    // 4(D)(2) = 16(4) time-barred
    expect(bridge.itcReversed16_4?.igstPaise).toBe(1000);
    // 4(D)(1) = reclaimed, must stay 0 (never 17(5))
    expect(bridge.itcReclaimedFromEarlier4B2?.igstPaise).toBe(0);
  });
});
