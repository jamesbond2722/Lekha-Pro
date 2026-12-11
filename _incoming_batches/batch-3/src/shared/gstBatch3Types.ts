/**
 * gstBatch3Types.ts
 * ---------------------------------------------------------------------------
 * Batch 3 shared types. Self-contained so Batch 4/5 can import without
 * pulling Batch 3 engine code.
 * ---------------------------------------------------------------------------
 */
import type { GstHeadAmounts, StatutoryWarning } from './gstBatch2Types';

export type ItcClass =
  | 'eligible_inputs'
  | 'eligible_services'
  | 'eligible_capital_goods'
  | 'common_credit'
  | 'ineligible_17_5'
  | 'non_business_17_1'
  | 'exempt_supply_only';

export interface ItcEligibilityInput {
  voucherType: string;
  isRcm: boolean;
  supplierGstin: string | null;
  supplierRegistrationStatus: 'registered' | 'unregistered' | 'composition' | 'unknown';
  hasIrn: boolean;
  hasValidEinvoice: boolean;
  supplyType:
    | 'goods' | 'services' | 'capital_goods' | 'motor_vehicle'
    | 'construction' | 'csr' | 'food_beverage' | 'club_membership'
    | 'personal' | 'free_samples' | 'other';
  isBusinessUse: boolean;
  isTaxableOutwardUse: boolean;
  motorVehicleSeats?: number;
  isGoodsTransportVehicle?: boolean;
  isPassengerTransport?: boolean;
  isDrivingSchool?: boolean;
  isDemoVehicle?: boolean;
  isResale?: boolean;
  isPlantAndMachinery?: boolean;
  isNonCapitalizedRepair?: boolean;
  isStatutoryEmployerObligation?: boolean;
  isSameCategoryOutward?: boolean;
  isCsr?: boolean;
  isPersonal?: boolean;
  isFreeSample?: boolean;
  isIncomeTaxDepreciationClaimedOnGst?: boolean;
}

export interface ItcEligibilityResult {
  itcClass: ItcClass;
  warnings: StatutoryWarning[];
  /** True when a statutory exception applies and ITC may be claimed. */
  overrideAvailable: boolean;
}

export type ReversalRuleCode = 'RULE_42' | 'RULE_42_ANNUAL' | 'RULE_43' | 'RULE_37' | 'RULE_37A';

export interface Rule42Input {
  period: string;
  // Common credit total per head (T).
  commonCredit: GstHeadAmounts;
  // T1: credit exclusively for taxable supplies.
  exclusiveTaxable: GstHeadAmounts;
  // T2: credit exclusively for exempt supplies.
  exclusiveExempt: GstHeadAmounts;
  // T3: credit for non-business use.
  nonBusiness: GstHeadAmounts;
  // T4: credit on which Sec 16(2)(b) payment not made / Sec 16(4) time-barred.
  timeBarred: GstHeadAmounts;
  // C1 = T - T1 - T2 - T3.
  // C2 = T4.
  // D1: credit attributable to T2 + 5% of C2.
  // D2: credit attributable to T3 + 5% of C2.
  // C3: remaining common credit = C1 - (D1 + D2).
  // E: turnover of exempt + Nil + Non-GST + Outward RCM + Land/Post-CC Building
  //    (SDV) + 1% of Securities Sale + warehoused pre-clearance (editable).
  exemptTurnoverPaise: number;
  // F: total turnover of the tax period.
  totalTurnoverPaise: number;
  // Sec 17(3) adjustment overrides (editable by accountant).
  sec17_3AdjustmentsPaise?: number;
  // When F <= 0, this must be the last tax period with F > 0 (Rule 42(1)(i) Expl).
  fallbackPreviousPeriod?: {
    exemptTurnoverPaise: number;
    totalTurnoverPaise: number;
    period: string;
  } | null;
  // Rule 42(2) annual true-up: prior months' cumulative reversal.
  annualCumulativeReversalPaise?: GstHeadAmounts;
}

export interface Rule42Result {
  T: GstHeadAmounts;
  T1: GstHeadAmounts;
  T2: GstHeadAmounts;
  T3: GstHeadAmounts;
  T4: GstHeadAmounts;
  C1: GstHeadAmounts;
  C2: GstHeadAmounts;
  D1: GstHeadAmounts;
  D2: GstHeadAmounts;
  C3: GstHeadAmounts;
  /** Reversal for this period per head (proportion E/F applied to C3). */
  reversalThisPeriodPaise: GstHeadAmounts;
  /** Effective E and F used (after fallback). */
  effectiveE_Paise: number;
  effectiveF_Paise: number;
  usedFallback: boolean;
  warnings: StatutoryWarning[];
}

export interface Rule43Input {
  capitalGoods: Array<{
    id: string;
    invoiceDate: string;
    totalItcPaise: number;
    igstItcPaise: number;
    cgstItcPaise: number;
    sgstItcPaise: number;
    cessItcPaise: number;
    usageMode: 'exclusive_taxable' | 'exclusive_exempt' | 'common';
    /** Months already accounted for prior to this run (0..60). */
    monthsElapsed: number;
    priorTmSumPaise: number;
  }>;
  // Common-credit share this period (E / F for Rule 43 Tc calcs).
  exemptTurnoverPaise: number;
  totalTurnoverPaise: number;
  // Set when a capital good switches from exclusive_taxable to common (5% reduction for remaining months).
  exclusiveToCommonSwitchIds?: string[];
}

export interface Rule43Result {
  items: Array<{
    id: string;
    monthlyTcPaise: number;      // Tc / 60
    thisMonthTmPaise: number;    // Actual Tm for this month
    cumulativeTmPaise: number;   // priorTmSum + thisMonthTm
    isMonth60: boolean;
    month60RemainderPaise: number;
    tieReductionPaise: number;
  }>;
  totalReversalThisPeriodPaise: number;
  warnings: StatutoryWarning[];
}

export interface Rule37Input {
  invoiceTotalPaise: number;
  unpaidPaise: number;
  invoiceDate: string;
  daysUnpaid: number;
  originalItcClaimed: GstHeadAmounts;
  /** True when the ECL never dipped below the reversal amount for the period. */
  eclUtilisedUncoveredPaise: number;
  isRcm: boolean;
  isScheduleI: boolean;
  isSec15_2_b: boolean;
}

export interface Rule37Result {
  reversalRequired: boolean;
  reversalPaise: GstHeadAmounts;
  /** 18% interest u/s 50(3) / Rule 88B(3) applies ONLY to utilised ITC. */
  rule88bUnutilisedInterestPaise: number;
  isReavailmentAllowedNoSec16_4: boolean;
  warnings: StatutoryWarning[];
}

export interface Rule37AInput {
  supplierGstin: string;
  invoiceNo: string;
  invoiceDate: string;
  originalItcClaimed: GstHeadAmounts;
  supplierFiled3bByCutoff: boolean;
  supplierFilingCutoffIso: string;
}

export interface Rule37AResult {
  reversalRequired: boolean;
  reversalDeadlineIso: string;
  reversalPaise: GstHeadAmounts;
  reavailAllowed: true;
  warnings: StatutoryWarning[];
}

export interface Gstr3bItcBridgeInputs {
  period: string;
  rule42: Rule42Result;
  rule43: Rule43Result;
  rule37Runs: Rule37Result[];
  rule37ARuns: Rule37AResult[];
  /** Gross 2B ITC in 4(A)(5) â€” supplied by caller from gstr2bEngine. */
  grossItcFrom2b: GstHeadAmounts;
  /** 17(5) blocked credit that must land in 4(B)(1). */
  blockedItc17_5: GstHeadAmounts;
  /** 16(4) time-barred + PoS restricted for 4(D)(2). */
  timeBarred16_4: GstHeadAmounts;
  /** Reclaimed from earlier 4(B)(2) (Rules 37 / 37A re-credit) for 4(D)(1). */
  reclaimedFromEarlier4B2: GstHeadAmounts;
}

export interface Gstr2bCutoffInput {
  invoiceDate: string;
  fiscalYearStartIso: string;
  gstr9FilingDate?: string;
  isDebitNote: boolean;
  debitNoteDate?: string;
  isUrpRcm: boolean;
  selfInvoiceDate?: string;
  isReavailment: boolean;
}
